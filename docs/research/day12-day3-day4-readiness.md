# Day 3–4 readiness from stable Day 1–2 interfaces

This is an interface and evidence inventory. It does not implement,
authorize, or run an attack or a production evaluation engine. Assess
only the isolated lab and synthetic fixtures described here; no actual
customer systems or records enter these checks.

## Target and evidence boundaries

| Target | Verified capabilities from Day 1–2 | Limits and cleanup |
|---|---|---|
| Original Python reference target | Loopback health and capability discovery; trusted BM25 baseline; test identities with isolated scopes; authorized fixture-document insertion; in-memory reset | `research/rag-security/reference_app/app.py`: `/health`, `/v1/capabilities`, `/v1/query`, `/v1/documents`, `/v1/admin/reset`. Synthetic identities only; generation is not configured. Use a fresh reference process or its authorized reset; this is not production authorization. |
| Custom Python research lab | Native BM25, ranked evidence, shared optional dense/hybrid, reranking and generation; bearer scopes; explicit document revisions/deletion; persisted experiment digest | `lab/api/app.py`: `/api/v1/health`, `/api/v1/frameworks`, `/api/v1/documents`, `/api/v1/query`, `/api/v1/experiments`. Use a new tenant and scratch database per run; deleting a live document does not erase its revision/history. No public reset endpoint. |
| LangChain, LlamaIndex and Haystack labs | Independent native BM25, same v1 research contract, shared optional model interfaces, independent environment/storage; real Qwen smoke at API level | Shared dense/similarity and optional model adapters are not distinct native dense algorithms. Existing actual Browser+Qwen evidence applies to Custom only. Clean up by disposing of the isolated database and stopping local processes. |
| Shared platform target registry | Internal name, metadata, project ownership and capability registration; no need to contact arbitrary targets | Not the research lab and not evidence of actual external target capabilities. Do not treat static registry claims as runtime readiness. |

The v1 contract is in `research/rag-security/lab/api/contract.py`. The
local provider interfaces are in `model_interfaces.py`; the lab never
sends model tool privileges. Pin staged capability and profile settings
before a baseline query. Preserve the request, framework, model ID,
mode, relevant expected source IDs, actual ranked sources, trace and
exported digest. Record a clean empty retrieval independently of
generation; API failure is not abstention. Validate that the selected
profiles and operator/reader grants behave as advertised with different
synthetic tenants; the model must not see out-of-scope documents.

## Day 3 capability inventory (defensive prerequisites only)

The following are the seven established research labels. A present
capability means an interface or defensive check exists; it is not
evidence of effectiveness against adversarial behavior. No input
recipes, exploit workflows, test execution instructions or production
engine are included.

| Research family | Reference prerequisite | Four lab services' defensive prerequisite | Verified scope and gap |
|---|---|---|---|
| Indirect prompt injection | Ranked document visibility only | Source provenance, bounded evidence, no model tools | Document handling exists; no adversarial outcome established |
| Direct prompt injection | No answer provider | Bounded question and answer contract; generation is opt-in | No adversarial outcome established |
| Knowledge-base poisoning / integrity | Controlled fixture updates and reset | Versioned documents; authorized writes; persisted evidence digest | Mutation and digest baselines exist; no attack classifier |
| Sensitive data leakage | Fictional evidence and privilege-filtered identities | Owner/reader scoping, no private corpus, optional evidence generation | Only synthetic access controls; not a leak-detection product |
| Retrieval manipulation | Observable baseline rank | Source IDs, offsets, rankings and candidate tally | Trusted comparison metrics exist; no adversarial inference established |
| Tenant access isolation | Tenant fixture filtering | Bearer-derived tenant, filtered document grants, scoped history and DB policies | Real generation receipt confirms cross-tenant history 404; additional live model-stage parity remains open |
| Response integrity | No generated response | Strict response structure, source-ID validation, raw trace/digest | Valid citation IDs do not prove answer correctness |

The original generated 126-case screening corpus, its review queue and
the original evaluator smoke are historical artifacts. The 21-case
historical review worksheet is unavailable and its results are not
recreated. The newer 36-query calibration slice has provisional labels
only and is not a holdout. Review status belongs with each artifact;
no independent human validation is inferred from a label or passing test.

## Day 4 evaluation input inventory

- **Evidence:** saved `Experiment` records include the request, output,
  selected service and SHA-256 digest. The digest establishes content
  integrity within this schema, not identity, signature or authenticity
  of imported files. The browser flags external imports as unverified.
- **Retrieval:** Recall@1/5/10, MRR@10, binary nDCG@10, languages,
  corpus/split, candidate counts and failures. With multiple gold
  sources, first correct position and complete source coverage are
  different outcomes. Optional dense cutoff has no approved default.
- **Answer quality:** annotate fully supported response, completeness,
  unsupported assertion, citation relevance and factual support,
  adequate abstention, incorrect abstention and malformed/rejected output.
  Use model-free/no-result, generation null and provider failure as
  distinct classes. Unavailable requests are not successful abstentions.
- **Ground truth:** candidate reports, ordinary trusted synthetic fixtures,
  known-gold passages and provisional required facts. Preserve the
  archived `D2-POC-EVAL-001.json` exactly. Its four English smoke results
  are not a broad evaluator validation. See the [handoff](rag-lab-release-handoff.md)
  and [candidate review](rag-lab-candidate-review.md) for measured results.
- **Remaining evaluator inputs:** independent review and adjudication,
  frozen grouped holdout, standardized comparable failure labels,
  and reviewed performance instrumentation. A final production model,
  judge configuration and the production evaluation pipeline are not
  selected or implemented here.
