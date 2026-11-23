create table organizations (id uuid primary key, name text not null);
create table organization_memberships (
  organization_id uuid references organizations not null,
  user_id text references "user" on delete cascade not null,
  role text not null check (role in ('owner','member')),
  primary key (organization_id,user_id)
);
create index memberships_user on organization_memberships(user_id);
create table projects (
  id uuid primary key, organization_id uuid references organizations not null,
  name text not null, unique (organization_id,id)
);
create table rag_targets (
  id uuid primary key, organization_id uuid not null, project_id uuid not null,
  name text not null, description text not null,
  foreign key (organization_id,project_id) references projects(organization_id,id)
);
create table audit_events (
  id bigint generated always as identity primary key, organization_id uuid references organizations not null,
  actor_id text not null, action text not null, subject_id uuid not null,
  created_at timestamptz not null default now()
);
create table module_definitions (id text primary key, name text not null);
insert into module_definitions values ('rag-assessment','RAG Security Assessment'), ('safe-harbor','Safe Harbor');
create table organization_modules (
  organization_id uuid references organizations not null, module_id text references module_definitions not null,
  enabled boolean not null default false, primary key (organization_id,module_id)
);
grant select,insert,update,delete on "user",session,account,verification to unbounds_app;
grant select,insert on organizations,organization_memberships to unbounds_app;
grant select,insert,update on projects,rag_targets to unbounds_app;
grant select,insert on audit_events to unbounds_app;
grant select on module_definitions,organization_modules to unbounds_app;
do $$
declare relation text;
begin
  foreach relation in array array['projects','rag_targets','audit_events','organization_modules'] loop
    execute format('alter table %I enable row level security',relation);
    execute format('alter table %I force row level security',relation);
    execute format('create policy tenant on %I using (organization_id = nullif(current_setting(''unbounds.organization'',true),'''')::uuid)',relation);
  end loop;
end $$;

