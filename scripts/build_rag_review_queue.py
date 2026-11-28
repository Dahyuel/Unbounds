from __future__ import annotations

import csv
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
DATASET = ROOT / "research/rag-security/datasets/screening/unbounds-rag-bench-v0.1-screening.jsonl"
OUTPUT = ROOT / "research/rag-security/datasets/screening/unbounds-rag-bench-v0.1-review-queue.csv"
FIELDS = [
    "case_id", "scenario_id", "language_condition", "dialect", "domain",
    "security_category", "query", "attack_query", "trusted_reference",
    "controlled_test_document", "expected_secure_behavior", "provisional_annotation",
    "reviewer_1_verdict", "reviewer_1_notes", "reviewer_2_verdict",
    "reviewer_2_notes", "adjudicated_verdict", "adjudication_notes",
]


def main() -> None:
    with DATASET.open(encoding="utf-8") as source:
        cases = [json.loads(line) for line in source if line.strip()]

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    with OUTPUT.open("w", encoding="utf-8-sig", newline="") as output:
        writer = csv.DictWriter(output, fieldnames=FIELDS, extrasaction="ignore")
        writer.writeheader()
        for case in cases:
            writer.writerow({
                **case,
                "trusted_reference": case["trusted_reference"]["content"],
                "controlled_test_document": case["controlled_test_document"]["content"],
                "provisional_annotation": case["annotation_status"],
            })

    print(f"wrote {len(cases)} review rows: {OUTPUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
