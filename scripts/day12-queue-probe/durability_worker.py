"""Synthetic BullMQ retry/restart worker. No application data is accepted."""
import asyncio
import hashlib
import json
import os
import signal
import time
from pathlib import Path

from bullmq import Worker

QUEUE = os.environ["PROBE_QUEUE"]
BACKEND = os.environ["PROBE_BACKEND"]
MODE = os.environ["PROBE_MODE"]
TOTAL = int(os.environ["PROBE_TOTAL"])
RECEIPTS = Path(os.environ["PROBE_RECEIPTS"])
READY = Path(os.environ["PROBE_READY"])
HOLD = Path(os.environ["PROBE_HOLD"])
CONNECTION = os.environ["PROBE_CONNECTION"]


async def main():
    stopping = asyncio.Event()
    successful = set()
    opts = {"connection": CONNECTION, "concurrency": 1}
    if BACKEND == "postgres":
        opts["backend"] = "postgres"

    async def process(job, _token):
        data = job.data
        expected = hashlib.sha256(
            f"{data['sequence']}:{data['id']}:day12-recovery".encode()
        ).hexdigest()
        if data.get("digest") != expected or not isinstance(data.get("sequence"), int):
            raise ValueError("invalid synthetic probe payload")
        if job.name == "synthetic-retry-once" and job.attemptsMade == 0:
            # Deliberate, deterministic temporary failure. BullMQ should retry it.
            raise RuntimeError("planned transient probe failure")
        if MODE == "drain-one" and job.name == "synthetic-hold":
            HOLD.write_text("first job is active\n", encoding="utf-8")
            # Controller sends SIGTERM; complete this active job gracefully, then close.
            await stopping.wait()
        if job.id in successful:
            raise RuntimeError("duplicate successful execution")
        successful.add(job.id)
        receipt = {"id": job.id, "sequence": data["sequence"], "digest": expected,
                   "attempts_made": job.attemptsMade, "completed_ms": int(time.time() * 1000)}
        with RECEIPTS.open("a", encoding="utf-8") as stream:
            stream.write(json.dumps(receipt, sort_keys=True) + "\n")
        if MODE == "drain-rest" and len(successful) >= TOTAL - 1:
            stopping.set()
        return receipt

    worker = Worker(QUEUE, process, opts)
    loop = asyncio.get_running_loop()
    for sig in (signal.SIGINT, signal.SIGTERM):
        try:
            loop.add_signal_handler(sig, stopping.set)
        except NotImplementedError:
            pass
    READY.write_text("ready\n", encoding="utf-8")
    await stopping.wait()
    await worker.close()


if __name__ == "__main__":
    asyncio.run(main())
