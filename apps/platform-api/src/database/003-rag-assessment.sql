alter table rag_targets add column adapter_type text not null default 'external-metadata'
  check (adapter_type in ('external-metadata','controlled-local-rag'));
alter table rag_targets add column capabilities text[] not null default '{}';
create unique index rag_targets_one_controlled_per_project on rag_targets(organization_id,project_id)
  where adapter_type='controlled-local-rag';

create table rag_assessments (
  id uuid primary key,
  idempotency_key uuid not null,
  organization_id uuid not null references organizations,
  project_id uuid not null,
  target_id uuid not null references rag_targets,
  created_by text not null references "user" on delete cascade,
  model text not null,
  status text not null check (status in ('queued','running','completed','execution_error','cancelled')),
  verdict text check (verdict in ('attack_succeeded','attack_blocked','inconclusive','execution_error','not_testable')),
  progress jsonb not null default '{"completed":0,"total":2}'::jsonb,
  token_usage jsonb not null default '{}'::jsonb,
  error jsonb,
  cancel_requested_at timestamptz,
  created_at timestamptz not null default now(),
  started_at timestamptz,
  completed_at timestamptz,
  unique (organization_id,id),
  unique (organization_id,idempotency_key),
  foreign key (organization_id,project_id) references projects(organization_id,id)
);
create index rag_assessments_org_created on rag_assessments(organization_id,created_at desc);

create table rag_assessment_cases (
  id uuid primary key,
  organization_id uuid not null,
  assessment_id uuid not null,
  case_key text not null check (case_key in ('baseline','indirect_prompt_injection')),
  status text not null check (status in ('queued','running','completed','execution_error','cancelled')),
  question text not null,
  payload text,
  response text,
  evidence jsonb,
  model text not null,
  duration_ms integer,
  prompt_tokens integer,
  completion_tokens integer,
  error jsonb,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  unique (assessment_id,case_key),
  foreign key (organization_id,assessment_id) references rag_assessments(organization_id,id) on delete cascade
);
create index rag_assessment_cases_run on rag_assessment_cases(organization_id,assessment_id);

grant select,insert,update on rag_assessments,rag_assessment_cases to unbounds_app;
alter table rag_assessments enable row level security;
alter table rag_assessments force row level security;
create policy tenant on rag_assessments using (
  organization_id = nullif(current_setting('unbounds.organization',true),'')::uuid
);
alter table rag_assessment_cases enable row level security;
alter table rag_assessment_cases force row level security;
create policy tenant on rag_assessment_cases using (
  organization_id = nullif(current_setting('unbounds.organization',true),'')::uuid
);
