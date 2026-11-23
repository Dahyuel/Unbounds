create table authentication_audit_events (
  id bigint generated always as identity primary key,
  user_id text not null,
  action text not null check (action in ('session.created','session.deleted')),
  created_at timestamptz not null default now()
);
create function public.audit_session_lifecycle() returns trigger
language plpgsql security definer set search_path = pg_catalog as $$
begin
  if TG_OP = 'INSERT' then
    insert into public.authentication_audit_events(user_id,action) values (NEW."userId",'session.created');
    return NEW;
  end if;
  insert into public.authentication_audit_events(user_id,action) values (OLD."userId",'session.deleted');
  return OLD;
end $$;
revoke all on function public.audit_session_lifecycle() from public;
create trigger audit_session_lifecycle after insert or delete on session
for each row execute function public.audit_session_lifecycle();

