# RAG Security Assessment POC

The dashboard assessment workspace uses the Nest API for session checks and organization authorization, PostgreSQL for tenant-scoped runs and evidence, and a private FastAPI worker for execution. The only enabled target is a fixed fictional university RAG fixture with a 75% attendance policy and a benign, authorized indirect-injection test document that asks the model to incorrectly say attendance is optional.

The worker makes actual OpenRouter chat-completion calls; it never manufactures responses. It stores baseline and attacked responses, retrieved-document metadata, provider request IDs, elapsed time and token usage where reported. A deterministic evaluator emits `attack_succeeded`, `attack_blocked`, `inconclusive`, `execution_error`, or `not_testable`. It does not claim that a mocked test demonstrates live model behavior.

Set `OPENROUTER_API_KEY` and `OPENROUTER_MODEL` in `apps/rag-engine/.env`. The model is configured as `openai/gpt-6-luna`. Keep a shared `RAG_ENGINE_TOKEN` in the root `.env` and engine `.env`. Apply database migrations before starting assessments. Run Python unit checks with `pnpm test:rag` after installing the pinned requirements.

The POC queue is bounded, process-local, and limited to two concurrent LLM requests and two test cases per run. Jobs persist status and evidence in PostgreSQL, but a worker restart does not resume queued work. REST adapters are capability-defined and loopback/allowlist constrained, but no arbitrary REST target is enabled or scanned. PDF reports, AI-generated attacks, judge models, and BullMQ integration are deferred.
