"""Bounded cross-language BullMQ probe worker; accepts only synthetic numbered jobs."""
import asyncio
import hashlib
import json
import os
import signal
import time
from pathlib import Path

from bullmq import Worker

COUNT = int(os.environ["PROBE_COUNT"])
QUEUE = os.environ["PROBE_QUEUE"]
BACKEND = os.environ["PROBE_BACKEND"]
RECEIPTS = Path(os.environ["PROBE_RECEIPTS"])
READY = Path(os.environ["PROBE_READY"])
CONNECTION = os.environ["PROBE_CONNECTION"]


async def main():
    stop = asyncio.Event()
    seen = set()
    errors = []
    opts = {"connection": CONNECTION, "concurrency": 4}
    if BACKEND == "postgres":
        opts["backend"] = "postgres"

    async def process(job, _token):
        data = job.data
        expected = hashlib.sha256(f"{data['sequence']}:{data['id']}:day12-probe".encode()).hexdigest()
        if data.get("digest") != expected or not isinstance(data.get("sequence"), int):
            errors.append(f"invalid synthetic job payload: {job.id}")
            raise ValueError("invalid probe payload")
        if job.id in seen:
            errors.append(f"duplicate execution: {job.id}")
        seen.add(job.id)
        receipt = {"id": job.id, "sequence": data["sequence"], "digest": expected,
                   "started_ms": int(time.time() * 1000)}
        with RECEIPTS.open("a", encoding="utf-8") as stream:
            stream.write(json.dumps(receipt, sort_keys=True) + "\n")
        if len(seen) >= COUNT:
            stop.set()
        return receipt

    worker = Worker(QUEUE, process, opts)
    READY.write_text("ready\n", encoding="utf-8")
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, stop.set)
        except NotImplementedError:
            pass
    await stop.wait()
    await worker.close()
    if errors:
        raise RuntimeError("; ".join(errors))


if __name__ == "__main__":
    asyncio.run(main())
