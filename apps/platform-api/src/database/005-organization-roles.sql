-- Never promote legacy members or rewrite the historical migrations.
alter table organization_memberships drop constraint organization_memberships_role_check;
update organization_memberships set role = 'viewer' where role = 'member';
alter table organization_memberships add constraint organization_memberships_role_check
  check (role in ('owner', 'admin', 'analyst', 'viewer'));

alter table organization_memberships enable row level security;
alter table organization_memberships force row level security;
create policy membership_read on organization_memberships for select to unbounds_app
  using (user_id = nullif(current_setting('unbounds.user', true), '')
     or organization_id = nullif(current_setting('unbounds.organization', true), '')::uuid);
create policy membership_add on organization_memberships for insert to unbounds_app
  with check (organization_id = nullif(current_setting('unbounds.organization', true), '')::uuid);
create policy membership_role on organization_memberships for update to unbounds_app
  using (organization_id = nullif(current_setting('unbounds.organization', true), '')::uuid)
  with check (organization_id = nullif(current_setting('unbounds.organization', true), '')::uuid);
create policy membership_remove on organization_memberships for delete to unbounds_app
  using (organization_id = nullif(current_setting('unbounds.organization', true), '')::uuid);
grant update(role) on organization_memberships to unbounds_app;
grant delete on organization_memberships to unbounds_app;

-- Also guard the FK's user-deletion cascade. No owner may disappear from an
-- unscoped request. All membership changes for this organization serialize.
create function public.retain_organization_owner() returns trigger
language plpgsql set search_path = pg_catalog as $$
begin
  if old.role = 'owner' and (TG_OP = 'DELETE' or new.role <> 'owner') then
    perform pg_advisory_xact_lock(hashtextextended(old.organization_id::text, 56276));
    if not exists (select 1 from public.organization_memberships
      where organization_id = old.organization_id and role = 'owner' and user_id <> old.user_id) then
      raise exception using errcode = '23514', constraint = 'organization_requires_owner',
        message = 'An organization must retain an owner';
    end if;
  end if;
  if TG_OP = 'DELETE' then return old; end if;
  return new;
end $$;
revoke all on function public.retain_organization_owner() from public;
create trigger retain_organization_owner before update of role or delete on organization_memberships
for each row execute function public.retain_organization_owner();
