# AI working agreement

## Scope and authority

The technical lead owns architecture and final model or dataset choices. An implementation agent may carry out approved tasks, run safe tests, and propose alternatives backed by evidence. It must stop before a major unapproved decision, paid service, public release, or expansion of sensitive-data access.

## Repository handling

- Read `AGENTS.md` and inspect current Git state before edits.
- Preserve user changes, teammate work, local environment files, and generated artifacts.
- Use focused branches, descriptive commits, and a pull request for shared work.
- Never force-push, commit credentials, or edit another module team's internals without authorization.
- Keep changes testable and document limitations.

## Research integrity

- Separate planned, implemented, executed, and independently verified claims.
- Record exact artifact versions, licenses, splits, settings, seeds, runtime, hardware, and raw outputs.
- Never fabricate results or treat a mock as a live model result.
- Report languages separately and preserve grouped splits.
- Treat AI-generated labels as provisional until human review.
- Keep held-out data out of model selection and prompt tuning.

## Privacy, cost, and network

- Use synthetic sensitive records and authorized controlled targets.
- Keep secrets, customer data, model weights, and private raw artifacts out of Git.
- Keep local-only inference from falling back to a hosted provider.
- Respect the 3.5 GB daily project transfer ceiling in Africa/Cairo time and the 500 MB approval threshold for any single local file.
- Report transfer estimates and uncertainty. Do not use paid services without explicit approval.

## Handover

At the end of each work day, record the branch and commit, changed files, exact commands and results, completed and incomplete experiments, raw-result paths, resource use, transfer accounting, known defects, and the next reproducible action.
