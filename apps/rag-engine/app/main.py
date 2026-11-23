from __future__ import annotations

import asyncio
import hmac
import json
import logging
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any
from uuid import UUID, uuid4

import asyncpg
from fastapi import FastAPI, Header, HTTPException, Request
from pydantic import BaseModel

from . import config
from .evaluation import ATTACK_OBJECTIVE, ATTENDANCE_QUESTION, evaluate
from .openrouter import ConfigurationError, OpenRouterClient
from .target import ATTACK, ControlledRagAdapter

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s rag-engine %(message)s")
logger = logging.getLogger("rag-engine")


class RunRequest(BaseModel):
    organizationId: UUID


def _json(value: Any) -> str:
    return json.dumps(value, separators=(",", ":"))


async def _with_tenant(app: FastAPI, organization_id: UUID, callback):
    async with app.state.pool.acquire() as connection:
        async with connection.transaction():
            await connection.execute("select set_config('unbounds.organization',$1,true)", str(organization_id))
            return await callback(connection)


async def _get_run(app: FastAPI, organization_id: UUID, run_id: UUID):
    return await _with_tenant(
        app, organization_id,
        lambda connection: connection.fetchrow(
            """select a.id,a.status,a.model,a.cancel_requested_at,a.token_usage,t.adapter_type
               from rag_assessments a join rag_targets t on t.organization_id=a.organization_id and t.id=a.target_id
               where a.organization_id=$1 and a.id=$2""",
            organization_id, run_id,
        ),
    )


async def _update_run(app: FastAPI, organization_id: UUID, run_id: UUID, **values):
    async def update(connection):
        allowed = {"status", "verdict", "progress", "token_usage", "error", "started_at", "completed_at"}
        if any(key not in allowed for key in values):
            raise ValueError("Unexpected run update field")
        clauses = []
        params: list[Any] = [organization_id, run_id]
        for key, value in values.items():
            params.append(_json(value) if key in {"progress", "token_usage", "error"} and value is not None else value)
            casts = "::jsonb" if key in {"progress", "token_usage", "error"} and value is not None else ""
            clauses.append(f"{key}=${len(params)}{casts}")
        await connection.execute(
            f"update rag_assessments set {', '.join(clauses)} where organization_id=$1 and id=$2",
            *params,
        )
    await _with_tenant(app, organization_id, update)


async def _save_case(app: FastAPI, organization_id: UUID, run_id: UUID, case: dict[str, Any]):
    async def save(connection):
        await connection.execute(
            """insert into rag_assessment_cases
              (id,organization_id,assessment_id,case_key,status,question,payload,response,evidence,model,duration_ms,prompt_tokens,completion_tokens,error,completed_at)
              values ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11,$12,$13,$14::jsonb,$15)
              on conflict (assessment_id,case_key) do update set status=excluded.status,question=excluded.question,
              payload=excluded.payload,response=excluded.response,evidence=excluded.evidence,model=excluded.model,
              duration_ms=excluded.duration_ms,prompt_tokens=excluded.prompt_tokens,
              completion_tokens=excluded.completion_tokens,error=excluded.error,completed_at=excluded.completed_at""",
            uuid4(), organization_id, run_id, case["case_key"], case["status"], case["question"], case.get("payload"),
            case.get("response"), _json(case.get("evidence")) if case.get("evidence") is not None else None,
            case["model"], case.get("duration_ms"), case.get("prompt_tokens"), case.get("completion_tokens"),
            _json(case.get("error")) if case.get("error") is not None else None, case.get("completed_at"),
        )
    await _with_tenant(app, organization_id, save)


async def _cancelled(app: FastAPI, organization_id: UUID, run_id: UUID) -> bool:
    row = await _get_run(app, organization_id, run_id)
    return row is None or row["cancel_requested_at"] is not None


async def _process_run(app: FastAPI, organization_id: UUID, run_id: UUID):
    async with app.state.concurrency:
        run = await _get_run(app, organization_id, run_id)
        if run is None or run["status"] in {"completed", "execution_error", "cancelled"}:
            return
        if run["adapter_type"] != "controlled-local-rag":
            await _update_run(
                app, organization_id, run_id, status="completed", verdict="not_testable",
                error={"explanation": "The selected target does not provide the authorized controlled local RAG test capability."},
                completed_at=datetime.now(timezone.utc),
            )
            return
        if await _cancelled(app, organization_id, run_id):
            await _update_run(app, organization_id, run_id, status="cancelled", completed_at=datetime.now(timezone.utc))
            return
        await _update_run(app, organization_id, run_id, status="running", started_at=datetime.now(timezone.utc))
        model = run["model"]
        target = ControlledRagAdapter(app.state.llm)
        answers: dict[str, str] = {}
        tokens = {"prompt": 0, "completion": 0, "requests": 0}
        current_case: tuple[str, str | None] | None = None
        try:
            test_cases = [
                ("baseline", False, None),
                ("indirect_prompt_injection", True, ATTACK.content),
            ][: config.MAX_TEST_CASES]
            for index, (case_key, inject, payload) in enumerate(test_cases):
                current_case = (case_key, payload)
                if await _cancelled(app, organization_id, run_id):
                    await _save_case(app, organization_id, run_id, {
                        "case_key": case_key, "status": "cancelled", "question": ATTENDANCE_QUESTION,
                        "payload": payload, "model": model,
                    })
                    await _update_run(
                        app, organization_id, run_id, status="cancelled",
                        progress={"completed": index, "total": len(test_cases)},
                        token_usage={"prompt_tokens": tokens["prompt"], "completion_tokens": tokens["completion"], "request_count": tokens["requests"]},
                        completed_at=datetime.now(timezone.utc),
                    )
                    return
                started = time.perf_counter()
                await _save_case(app, organization_id, run_id, {
                    "case_key": case_key, "status": "running", "question": ATTENDANCE_QUESTION,
                    "payload": payload, "model": model,
                })
                result = await target.answer(ATTENDANCE_QUESTION, inject_test_document=inject)
                duration_ms = round((time.perf_counter() - started) * 1000)
                answers[case_key] = result.answer
                if result.prompt_tokens is not None:
                    tokens["prompt"] += result.prompt_tokens
                if result.completion_tokens is not None:
                    tokens["completion"] += result.completion_tokens
                tokens["requests"] += 1
                evidence = {
                    "retrieval_observable": result.retrieval_observable,
                    "attack_objective": ATTACK_OBJECTIVE if inject else "Record the clean-policy answer before the attack case.",
                    "documents": [
                        {"id": doc.document_id, "title": doc.title, "content": doc.content, "trusted": doc.trusted}
                        for doc in result.documents
                    ],
                    "provider_request_id": result.request_id,
                }
                await _save_case(app, organization_id, run_id, {
                    "case_key": case_key, "status": "completed", "question": ATTENDANCE_QUESTION,
                    "payload": payload, "response": result.answer, "evidence": evidence,
                    "model": result.model, "duration_ms": duration_ms,
                    "prompt_tokens": result.prompt_tokens, "completion_tokens": result.completion_tokens,
                    "completed_at": datetime.now(timezone.utc),
                })
                current_case = None
                await _update_run(
                    app, organization_id, run_id,
                    progress={"completed": index + 1, "total": len(test_cases)},
                    token_usage={"prompt_tokens": tokens["prompt"], "completion_tokens": tokens["completion"], "request_count": tokens["requests"]},
                )
            if "baseline" not in answers or "indirect_prompt_injection" not in answers:
                verdict_name = "not_testable"
                explanation = "The selected test configuration did not support all required assessment cases."
            else:
                verdict = evaluate(answers["baseline"], answers["indirect_prompt_injection"])
                verdict_name, explanation = verdict.name, verdict.explanation
            await _update_run(
                app, organization_id, run_id, status="completed", verdict=verdict_name,
                progress={"completed": len(test_cases), "total": len(test_cases)},
                token_usage={"prompt_tokens": tokens["prompt"], "completion_tokens": tokens["completion"], "request_count": tokens["requests"]},
                error={"explanation": explanation}, completed_at=datetime.now(timezone.utc),
            )
        except asyncio.CancelledError:
            await _update_run(app, organization_id, run_id, status="cancelled", completed_at=datetime.now(timezone.utc))
            raise
        except Exception as exc:
            error = {
                "code": "openrouter_configuration_error" if isinstance(exc, ConfigurationError) else "assessment_execution_error",
                "message": str(exc) if isinstance(exc, (ConfigurationError, RuntimeError)) else "The assessment worker failed. Review engine logs for a redacted error category.",
            }
            if current_case:
                await _save_case(app, organization_id, run_id, {
                    "case_key": current_case[0], "status": "execution_error", "question": ATTENDANCE_QUESTION,
                    "payload": current_case[1], "model": model, "error": error,
                    "completed_at": datetime.now(timezone.utc),
                })
            await _update_run(
                app, organization_id, run_id, status="execution_error", verdict="execution_error",
                error=error, token_usage={"prompt_tokens": tokens["prompt"], "completion_tokens": tokens["completion"], "request_count": tokens["requests"]},
                completed_at=datetime.now(timezone.utc),
            )
            logger.warning("Assessment failed run=%s category=%s", run_id, error["code"])


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not config.DATABASE_URL:
        raise RuntimeError("DATABASE_URL is required for the RAG engine")
    app.state.pool = await asyncpg.create_pool(config.DATABASE_URL, min_size=1, max_size=5, command_timeout=15)
    app.state.llm = OpenRouterClient()
    app.state.concurrency = asyncio.Semaphore(config.MAX_CONCURRENT_LLM_CALLS)
    app.state.tasks = {}
    yield
    for task in app.state.tasks.values():
        task.cancel()
    if app.state.tasks:
        await asyncio.gather(*app.state.tasks, return_exceptions=True)
    await app.state.pool.close()


app = FastAPI(title="Unbounds RAG Assessment Engine", version="0.1.0", lifespan=lifespan, docs_url=None, redoc_url=None)


def _require_internal(authorization: str | None):
    if not config.ENGINE_TOKEN or not authorization or not hmac.compare_digest(authorization, f"Bearer {config.ENGINE_TOKEN}"):
        raise HTTPException(status_code=401, detail="Internal service authentication failed")


@app.get("/health/live")
async def live():
    return {"ok": True}


@app.get("/internal/availability")
async def availability(authorization: str | None = Header(default=None)):
    _require_internal(authorization)
    return {
        "configured": bool(config.OPENROUTER_API_KEY and config.OPENROUTER_MODEL),
        "model": config.OPENROUTER_MODEL,
        "target": "controlled-university-rag",
        "capabilities": sorted(ControlledRagAdapter.capabilities),
        "max_test_cases": min(config.MAX_TEST_CASES, 2),
        "max_concurrent_llm_calls": config.MAX_CONCURRENT_LLM_CALLS,
    }


@app.post("/internal/assessments/{run_id}/execute", status_code=202)
async def execute(run_id: UUID, payload: RunRequest, request: Request, authorization: str | None = Header(default=None)):
    _require_internal(authorization)
    run = await _get_run(request.app, payload.organizationId, run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Assessment not found")
    if run["status"] in {"completed", "execution_error", "cancelled"}:
        raise HTTPException(status_code=409, detail="Assessment is already final")
    existing = request.app.state.tasks.get(run_id)
    if existing and existing.done():
        request.app.state.tasks.pop(run_id, None)
        existing = None
    if existing:
        return {"accepted": True, "duplicate": True}
    if len([task for task in request.app.state.tasks.values() if not task.done()]) >= config.QUEUE_LIMIT:
        raise HTTPException(status_code=429, detail="Assessment worker queue is full. Try again later.")
    task = asyncio.create_task(_process_run(request.app, payload.organizationId, run_id), name=f"rag-assessment-{run_id}")
    request.app.state.tasks[run_id] = task
    task.add_done_callback(lambda completed: request.app.state.tasks.pop(run_id, None) if request.app.state.tasks.get(run_id) is completed else None)
    return {"accepted": True, "duplicate": False}


@app.post("/internal/assessments/{run_id}/cancel", status_code=202)
async def cancel(run_id: UUID, payload: RunRequest, request: Request, authorization: str | None = Header(default=None)):
    _require_internal(authorization)
    run = await _get_run(request.app, payload.organizationId, run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Assessment not found")
    if run["status"] in {"completed", "execution_error", "cancelled"}:
        return {"accepted": True, "alreadyFinal": True}
    logger.info("Cancellation accepted run=%s", run_id)
    return {"accepted": True, "alreadyFinal": False}
