-- =====================================================================
-- Studio Manager: migration 003
--
-- Bug found while testing: the trigger that freezes published consent
-- form versions also blocked two legitimate things:
--   1. Deleting a login (auth user) who once published a form, because
--      form_template_versions.created_by is "on delete set null", which
--      is an UPDATE of a frozen row.
--   2. Deleting a whole business or form (cascade), e.g. when a shop
--      closes its account.
-- The wording of a published version still can't be changed or deleted
-- on its own. Only these two cases are now allowed.
-- =====================================================================

create or replace function private.freeze_published_version()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    -- pg_trigger_depth() > 1: this delete comes from a cascade (the form or
    -- the whole business is being deleted), not from someone deleting
    -- one signed version.
    if old.published_at is not null and pg_trigger_depth() <= 1 then
      raise exception 'published form versions cannot be deleted';
    end if;
    return old;
  end if;

  if old.published_at is not null then
    -- Allow only "who created it" to be cleared when that login is deleted.
    if new.created_by is null
       and (new.id, new.business_id, new.template_id, new.version, new.schema, new.published_at, new.created_at)
           is not distinct from
           (old.id, old.business_id, old.template_id, old.version, old.schema, old.published_at, old.created_at) then
      return new;
    end if;
    raise exception 'form version % is published and frozen; create a new version', old.version;
  end if;
  return new;
end $$;
