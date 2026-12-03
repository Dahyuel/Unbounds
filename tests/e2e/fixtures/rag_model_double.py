"""Deterministic local model double for the browser contract, not inference."""
import json

from fastapi import FastAPI, HTTPException

app = FastAPI()

@app.get("/health")
def health():
    return {"ok": True}


@app.post("/v1/embeddings")
def embeddings(request: dict):
    if request.get("model") != "fixture-embeddings":
        raise HTTPException(422)
    values = []
    for i, text in enumerate(request["input"]):
        lower = text.casefold()
        vector = [1, 0, 0] if "refund" in lower else [0, 0, 1] if "moon" in lower else [0, 1, 0]
        values.append({"index": i, "embedding": vector})
    return {"data": values}


@app.post("/v1/rerank")
def rerank(request: dict):
    if request.get("model") != "fixture-reranker":
        raise HTTPException(422)
    return {"results": [{"index": i, "relevance_score": 0.9}
                        for i, doc in enumerate(request["documents"])]}


@app.post("/v1/chat/completions")
def generate(request: dict):
    if request.get("model") != "fixture-generator" or "tools" in request:
        raise HTTPException(422)
    data = json.loads(request["messages"][-1]["content"])
    evidence = data["evidence"]
    assert len(evidence) == 1 and evidence[0]["title"] == "Synthetic refund policy"
    text = json.dumps({"answer":"Request a photo for a damaged item.", "citations":[evidence[0]["id"]]})
    return {"choices":[{"message":{"content":text}}]}
