-- =====================================================================
-- Studio Manager: core schema, migration 001
-- Target: Supabase Postgres 15+ (Mumbai region). Run once in the SQL editor
-- or save as supabase/migrations/<timestamp>_core_schema.sql.
--
-- Shape of the design (details in README.md):
--   * every tenant table has business_id; RLS checks it against members
--   * composite foreign keys (business_id, id) stop cross-tenant links
--   * form templates are versioned JSON; published versions are frozen
--   * the public intake form never touches tables directly: a Next.js
--     route using the service role calls submit_intake()
--   * consent answers are readable only through open_submission(), which
--     writes to access_log first
--   * files live in a private bucket with no client-side policies; the
--     app hands out short-lived signed URLs from a server route
-- =====================================================================

create extension if not exists pg_trgm  with schema extensions;
create extension if not exists pgcrypto with schema extensions;   -- already on in Supabase

-- Helpers live in a schema that the Supabase API does not expose.
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 1. Businesses, branches, members (shared core, also used by Vasool)
-- ---------------------------------------------------------------------

create table public.businesses (
  id            uuid primary key default gen_random_uuid(),
  name          text not null check (length(trim(name)) between 1 and 120),
  vertical      text not null default 'tattoo'
                check (vertical in ('tattoo','piercing','salon','spa','clinic','other')),
  modules       text[] not null default '{studio}',     -- 'studio', later 'vasool'
  plan          text not null default 'pilot'
                check (plan in ('pilot','starter','studio','studio_plus','cancelled')),
  plan_renews_at timestamptz,
  timezone      text not null default 'Asia/Kolkata',
  logo_path     text,                                   -- path in the 'business-assets' bucket
  settings      jsonb not null default '{}'::jsonb,
  -- DPDP: who clients contact about their data (shown in every notice)
  privacy_contact_name  text,
  privacy_contact_email text,
  privacy_contact_phone text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create table public.branches (
  id                uuid primary key default gen_random_uuid(),
  business_id       uuid not null references public.businesses(id) on delete cascade,
  name              text not null,
  address           text,
  phone             text,
  google_review_url text,                 -- each studio has its own Google listing
  opening_hours     jsonb not null default '{}'::jsonb,
                    -- {"mon":[["10:00","20:00"]], "tue":[], ...}
  active            boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (business_id, id)
);

create table public.members (
  id                uuid primary key default gen_random_uuid(),
  business_id       uuid not null references public.businesses(id) on delete cascade,
  user_id           uuid references auth.users(id) on delete set null,  -- null = artist with no login
  display_name      text not null,
  phone             text,
  role              text not null default 'staff' check (role in ('owner','manager','staff')),
  is_artist         boolean not null default false,
  default_branch_id uuid,
  active            boolean not null default true,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (business_id, id),
  unique (business_id, user_id),
  foreign key (business_id, default_branch_id)
    references public.branches (business_id, id) on delete set null (default_branch_id)
);
create index members_user_idx on public.members (user_id) where active;

-- ---------------------------------------------------------------------
-- 2. RLS helper functions
--    Wrapped in (select ...) inside policies so Postgres runs them once
--    per query, not once per row.
-- ---------------------------------------------------------------------

create or replace function private.my_business_ids()
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select m.business_id from public.members m
  where m.user_id = (select auth.uid()) and m.active
$$;

create or replace function private.my_business_ids_with_role(p_roles text[])
returns setof uuid
language sql stable security definer set search_path = ''
as $$
  select m.business_id from public.members m
  where m.user_id = (select auth.uid()) and m.active and m.role = any (p_roles)
$$;

create or replace function private.my_member_id(p_business_id uuid)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select m.id from public.members m
  where m.user_id = (select auth.uid()) and m.business_id = p_business_id and m.active
$$;

revoke all on function private.my_business_ids() from public, anon;
revoke all on function private.my_business_ids_with_role(text[]) from public, anon;
revoke all on function private.my_member_id(uuid) from public, anon;
grant execute on function private.my_business_ids() to authenticated, service_role;
grant execute on function private.my_business_ids_with_role(text[]) to authenticated, service_role;
grant execute on function private.my_member_id(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3. Clients and their custom fields
-- ---------------------------------------------------------------------

-- Per-business definitions of extra client fields. "field" uses the same
-- JSON shape as a form field (see form-template-format.md), so one
-- renderer and one validator handle both.
create table public.client_field_defs (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  key          text not null check (key ~ '^[a-z][a-z0-9_]{0,39}$'),
  field        jsonb not null check (jsonb_typeof(field) = 'object'),
  sort_order   int not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now(),
  unique (business_id, key)
);

create table public.clients (
  id                  uuid primary key default gen_random_uuid(),
  business_id         uuid not null references public.businesses(id) on delete cascade,
  full_name           text not null,
  phone               text check (phone ~ '^\+[1-9][0-9]{6,14}$'),  -- E.164, e.g. +919876543210
  email               text,
  date_of_birth       date,
  gender              text,
  custom              jsonb not null default '{}'::jsonb
                      check (jsonb_typeof(custom) = 'object'),     -- keys from client_field_defs
  notes               text,
  whatsapp_opt_in     boolean not null default false,  -- consent to non-essential messages (reviews)
  whatsapp_opt_in_at  timestamptz,
  first_branch_id     uuid,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  unique (business_id, id),
  foreign key (business_id, first_branch_id)
    references public.branches (business_id, id) on delete set null (first_branch_id)
);
-- One client per phone number per business (returning clients are found by phone).
create unique index clients_business_phone_uq on public.clients (business_id, phone) where phone is not null;
create index clients_name_trgm_idx on public.clients using gin (full_name extensions.gin_trgm_ops);
create index clients_business_created_idx on public.clients (business_id, created_at desc);
create index clients_custom_idx on public.clients using gin (custom jsonb_path_ops);

-- ---------------------------------------------------------------------
-- 4. Form templates (versioned)
-- ---------------------------------------------------------------------

create table public.form_templates (
  id                 uuid primary key default gen_random_uuid(),
  business_id        uuid not null references public.businesses(id) on delete cascade,
  name               text not null,
  kind               text not null default 'consent'
                     check (kind in ('consent','intake','aftercare','feedback','other')),
  service_types      text[],             -- e.g. '{tattoo}'; null = any service
  current_version_id uuid,               -- the published version new submissions use
  archived           boolean not null default false,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  unique (business_id, id)
);

create table public.form_template_versions (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null,
  template_id   uuid not null,
  version       int  not null check (version > 0),
  schema        jsonb not null check (
                  jsonb_typeof(schema) = 'object'
                  and (schema->>'format') is not null
                  and jsonb_typeof(schema->'sections') = 'array'),
  published_at  timestamptz,             -- null = draft; frozen once set
  created_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  unique (template_id, version),
  unique (business_id, id),
  foreign key (business_id, template_id)
    references public.form_templates (business_id, id) on delete cascade
);

alter table public.form_templates
  add foreign key (business_id, current_version_id)
  references public.form_template_versions (business_id, id)
  on delete set null (current_version_id)
  deferrable initially deferred;

-- A signed consent must always point at the exact wording the client saw,
-- so a published version can never change. Edit = new version.
create or replace function private.freeze_published_version()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if old.published_at is not null then
      raise exception 'published form versions cannot be deleted';
    end if;
    return old;
  end if;
  if old.published_at is not null then
    raise exception 'form version % is published and frozen; create a new version', old.version;
  end if;
  return new;
end $$;

create trigger form_template_versions_freeze
  before update or delete on public.form_template_versions
  for each row execute function private.freeze_published_version();

-- current_version_id may only point at a published version of the same template
create or replace function private.check_current_version()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.current_version_id is not null and not exists (
    select 1 from public.form_template_versions v
    where v.id = new.current_version_id and v.template_id = new.id and v.published_at is not null
  ) then
    raise exception 'current_version_id must be a published version of this template';
  end if;
  return new;
end $$;

create constraint trigger form_templates_current_version_check
  after insert or update of current_version_id on public.form_templates
  deferrable initially deferred
  for each row execute function private.check_current_version();

-- ---------------------------------------------------------------------
-- 5. Intake links (tablet kiosk or QR code)
-- ---------------------------------------------------------------------

create table public.intake_links (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  branch_id    uuid not null,
  template_id  uuid not null,
  token        text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  mode         text not null default 'single_use' check (mode in ('kiosk','single_use')),
  expires_at   timestamptz not null default now() + interval '1 day',
  used_at      timestamptz,
  revoked_at   timestamptz,
  created_by   uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now(),
  foreign key (business_id, branch_id) references public.branches (business_id, id) on delete cascade,
  foreign key (business_id, template_id) references public.form_templates (business_id, id) on delete cascade
);
create index intake_links_business_idx on public.intake_links (business_id, created_at desc);

-- ---------------------------------------------------------------------
-- 6. Visits
-- ---------------------------------------------------------------------

create table public.visits (
  id            uuid primary key default gen_random_uuid(),
  business_id   uuid not null references public.businesses(id) on delete cascade,
  branch_id     uuid not null,
  client_id     uuid,                  -- null after the client's data is erased
  artist_id     uuid,                  -- members.id
  service_type  text,                  -- 'tattoo','piercing','touch_up', business-defined
  description   text,                  -- e.g. "fine-line rose, left forearm"
  status        text not null default 'checked_in'
                check (status in ('checked_in','in_progress','completed','cancelled')),
  visit_at      timestamptz not null default now(),
  completed_at  timestamptz,
  amount        numeric(10,2) check (amount >= 0),
  currency      char(3) not null default 'INR',
  notes         text,
  created_by    uuid references auth.users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (business_id, id),
  foreign key (business_id, branch_id) references public.branches (business_id, id),
  foreign key (business_id, client_id)
    references public.clients (business_id, id) on delete set null (client_id),
  foreign key (business_id, artist_id)
    references public.members (business_id, id) on delete set null (artist_id)
);
create index visits_business_time_idx on public.visits (business_id, visit_at desc);
create index visits_branch_time_idx   on public.visits (business_id, branch_id, visit_at desc);
create index visits_artist_time_idx   on public.visits (business_id, artist_id, visit_at desc);
create index visits_client_idx        on public.visits (business_id, client_id, visit_at desc);

-- ---------------------------------------------------------------------
-- 7. Form submissions (signed consent and intake answers)
-- ---------------------------------------------------------------------

create table public.form_submissions (
  id                  uuid primary key default gen_random_uuid(),
  business_id         uuid not null references public.businesses(id) on delete cascade,
  branch_id           uuid,
  client_id           uuid not null,
  visit_id            uuid,
  template_version_id uuid not null,
  answers             jsonb not null check (jsonb_typeof(answers) = 'object'),
  -- DPDP evidence: which notice was shown, when consent was given, from what device,
  -- and the guardian's details if the client is under 18.
  consent             jsonb not null default '{}'::jsonb,
  submitted_via       text not null check (submitted_via in ('kiosk','qr','staff')),
  submitted_at        timestamptz not null default now(),
  unique (business_id, id),
  foreign key (business_id, branch_id)
    references public.branches (business_id, id) on delete set null (branch_id),
  foreign key (business_id, client_id)
    references public.clients (business_id, id) on delete cascade,
  foreign key (business_id, visit_id)
    references public.visits (business_id, id) on delete set null (visit_id),
  foreign key (business_id, template_version_id)
    references public.form_template_versions (business_id, id)
);
create index form_submissions_client_idx on public.form_submissions (business_id, client_id, submitted_at desc);
create index form_submissions_visit_idx  on public.form_submissions (business_id, visit_id);
create index form_submissions_time_idx   on public.form_submissions (business_id, submitted_at desc);

-- ---------------------------------------------------------------------
-- 8. Files (signatures, ID scans, photos). Rows here, bytes in Storage.
-- ---------------------------------------------------------------------

create table public.files (
  id             uuid primary key default gen_random_uuid(),
  business_id    uuid not null references public.businesses(id) on delete cascade,
  client_id      uuid,
  visit_id       uuid,
  submission_id  uuid,
  field_id       text,                    -- the form field that captured it, if any
  kind           text not null check (kind in
                   ('signature','id_document','area_photo','work_photo','healed_photo','other')),
  sensitivity    text not null default 'normal' check (sensitivity in ('normal','health','id')),
  bucket         text not null default 'client-files',
  path           text not null,           -- '<business_id>/<client_id>/<uuid>.jpg'
  mime_type      text,
  size_bytes     int,
  uploaded_by    uuid references auth.users(id) on delete set null,
  created_at     timestamptz not null default now(),
  unique (bucket, path),
  check (path like business_id::text || '/%'),   -- a tenant's files stay under its folder
  foreign key (business_id, client_id)
    references public.clients (business_id, id) on delete cascade,
  foreign key (business_id, visit_id)
    references public.visits (business_id, id) on delete set null (visit_id),
  foreign key (business_id, submission_id)
    references public.form_submissions (business_id, id) on delete cascade
);
create index files_client_idx on public.files (business_id, client_id, created_at desc);
create index files_visit_idx  on public.files (business_id, visit_id);
create index files_submission_idx on public.files (business_id, submission_id);

-- ---------------------------------------------------------------------
-- 9. Follow-up rules and the daily task list
-- ---------------------------------------------------------------------

create table public.follow_up_rules (
  id                uuid primary key default gen_random_uuid(),
  business_id       uuid not null references public.businesses(id) on delete cascade,
  name              text not null,
  purpose           text not null check (purpose in ('aftercare','healed_photo','review','rebook','other')),
  service_types     text[],               -- null = every completed visit
  offset_days       int not null check (offset_days between 0 and 365),
  message_template  text not null,        -- placeholders: {{first_name}} {{artist_name}}
                                          -- {{branch_name}} {{business_name}} {{review_link}}
  requires_opt_in   boolean not null default false,  -- true for review/marketing messages
  active            boolean not null default true,
  sort_order        int not null default 0,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  unique (business_id, id)
);

create table public.follow_up_tasks (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references public.businesses(id) on delete cascade,
  rule_id      uuid not null,
  visit_id     uuid not null,
  client_id    uuid not null,
  branch_id    uuid not null,
  due_date     date not null,
  status       text not null default 'pending' check (status in ('pending','sent','skipped','failed')),
  channel      text not null default 'whatsapp_link' check (channel in ('whatsapp_link','whatsapp_api','sms','manual')),
  acted_by     uuid references auth.users(id) on delete set null,
  acted_at     timestamptz,
  created_at   timestamptz not null default now(),
  unique (rule_id, visit_id),
  foreign key (business_id, rule_id)   references public.follow_up_rules (business_id, id) on delete cascade,
  foreign key (business_id, visit_id)  references public.visits (business_id, id) on delete cascade,
  foreign key (business_id, client_id) references public.clients (business_id, id) on delete cascade,
  foreign key (business_id, branch_id) references public.branches (business_id, id) on delete cascade
);
-- "Today's list": pending tasks due today or overdue, per branch
create index follow_up_tasks_due_idx on public.follow_up_tasks (business_id, branch_id, due_date)
  where status = 'pending';
create index follow_up_tasks_client_idx on public.follow_up_tasks (business_id, client_id);

-- ---------------------------------------------------------------------
-- 10. Access log (append-only)
-- ---------------------------------------------------------------------

create table public.access_log (
  id             bigint generated always as identity primary key,
  business_id    uuid not null references public.businesses(id) on delete cascade,
  actor_user_id  uuid,                 -- auth.users id; null = system/public intake
  actor_member_id uuid,
  action         text not null check (action in
                   ('view','download','export','create','update','erase','submit','login')),
  entity_type    text not null,        -- 'form_submission','file','client',...
  entity_id      uuid,
  detail         jsonb not null default '{}'::jsonb,
  at             timestamptz not null default now()
);
create index access_log_business_time_idx on public.access_log (business_id, at desc);
create index access_log_entity_idx on public.access_log (business_id, entity_type, entity_id);

-- ---------------------------------------------------------------------
-- 11. Triggers: updated_at, plan limits, follow-up generation
-- ---------------------------------------------------------------------

create or replace function private.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at := now(); return new; end $$;

create trigger businesses_touch before update on public.businesses for each row execute function private.touch_updated_at();
create trigger branches_touch   before update on public.branches   for each row execute function private.touch_updated_at();
create trigger members_touch    before update on public.members    for each row execute function private.touch_updated_at();
create trigger clients_touch    before update on public.clients    for each row execute function private.touch_updated_at();
create trigger templates_touch  before update on public.form_templates for each row execute function private.touch_updated_at();
create trigger visits_touch     before update on public.visits     for each row execute function private.touch_updated_at();
create trigger rules_touch      before update on public.follow_up_rules for each row execute function private.touch_updated_at();

-- Branch limit per plan (Starter 1, Studio and Studio Plus 3, pilot 3)
create or replace function private.enforce_branch_limit()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_plan  text;
  v_limit int;
  v_count int;
begin
  -- Not your business? Say nothing here and let RLS reject the row.
  if auth.uid() is not null
     and new.business_id not in (select private.my_business_ids()) then
    return new;
  end if;
  select plan into v_plan from public.businesses where id = new.business_id for update;
  v_limit := case v_plan when 'starter' then 1 when 'cancelled' then 0 else 3 end;
  select count(*) into v_count from public.branches
   where business_id = new.business_id and active and id <> new.id;
  if new.active and v_count >= v_limit then
    raise exception 'Plan % allows % active branch(es)', v_plan, v_limit
      using errcode = 'P0001', hint = 'upgrade_plan';
  end if;
  return new;
end $$;

create trigger branches_plan_limit
  before insert or update of active on public.branches
  for each row execute function private.enforce_branch_limit();

-- When a visit is completed, create its follow-up tasks. Cancelled visits
-- lose their pending tasks.
create or replace function private.set_completed_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.status = 'completed' and new.completed_at is null then
    new.completed_at := now();
  end if;
  return new;
end $$;

create trigger visits_set_completed_at
  before insert or update of status on public.visits
  for each row execute function private.set_completed_at();

create or replace function private.create_follow_up_tasks()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if new.status = 'completed' and new.client_id is not null
     and (tg_op = 'INSERT' or old.status is distinct from 'completed') then
    insert into public.follow_up_tasks (business_id, rule_id, visit_id, client_id, branch_id, due_date)
    select new.business_id, r.id, new.id, new.client_id, new.branch_id,
           (new.completed_at at time zone b.timezone)::date + r.offset_days
      from public.follow_up_rules r
      join public.businesses b on b.id = r.business_id
      join public.clients c on c.id = new.client_id
     where r.business_id = new.business_id
       and r.active
       and (r.service_types is null or new.service_type = any (r.service_types))
       and (not r.requires_opt_in or c.whatsapp_opt_in)
       and c.phone is not null
    on conflict (rule_id, visit_id) do nothing;
  elsif new.status = 'cancelled' and tg_op = 'UPDATE' then
    delete from public.follow_up_tasks where visit_id = new.id and status = 'pending';
  end if;
  return null;
end $$;

create trigger visits_follow_ups
  after insert or update of status on public.visits
  for each row execute function private.create_follow_up_tasks();

-- ---------------------------------------------------------------------
-- 12. Row-level security
-- ---------------------------------------------------------------------

alter table public.businesses             enable row level security;
alter table public.branches               enable row level security;
alter table public.members                enable row level security;
alter table public.client_field_defs      enable row level security;
alter table public.clients                enable row level security;
alter table public.form_templates         enable row level security;
alter table public.form_template_versions enable row level security;
alter table public.intake_links           enable row level security;
alter table public.visits                 enable row level security;
alter table public.form_submissions       enable row level security;
alter table public.files                  enable row level security;
alter table public.follow_up_rules        enable row level security;
alter table public.follow_up_tasks        enable row level security;
alter table public.access_log             enable row level security;

-- The public (anon) role gets nothing. Intake goes through the server.
revoke all on all tables in schema public from anon;

-- businesses: members read; owner edits a few columns; created via create_business()
create policy businesses_select on public.businesses for select to authenticated
  using (id in (select private.my_business_ids()));
create policy businesses_update on public.businesses for update to authenticated
  using (id in (select private.my_business_ids_with_role('{owner}')))
  with check (id in (select private.my_business_ids_with_role('{owner}')));
revoke insert, update, delete on public.businesses from authenticated;
grant update (name, vertical, timezone, logo_path, settings,
              privacy_contact_name, privacy_contact_email, privacy_contact_phone)
  on public.businesses to authenticated;   -- plan/modules change only via the Razorpay webhook (service role)

-- Setup tables: all members read, owner/manager write
do $$
declare t text;
begin
  foreach t in array array['branches','client_field_defs','form_templates',
                           'form_template_versions','follow_up_rules'] loop
    execute format($f$
      create policy %1$s_select on public.%1$s for select to authenticated
        using (business_id in (select private.my_business_ids()));
      create policy %1$s_insert on public.%1$s for insert to authenticated
        with check (business_id in (select private.my_business_ids_with_role('{owner,manager}')));
      create policy %1$s_update on public.%1$s for update to authenticated
        using (business_id in (select private.my_business_ids_with_role('{owner,manager}')))
        with check (business_id in (select private.my_business_ids_with_role('{owner,manager}')));
      create policy %1$s_delete on public.%1$s for delete to authenticated
        using (business_id in (select private.my_business_ids_with_role('{owner,manager}')));
    $f$, t);
  end loop;
end $$;

-- members: everyone in the business sees the team; owners manage anyone,
-- managers manage staff only (so nobody can promote themselves to owner)
create policy members_select on public.members for select to authenticated
  using (business_id in (select private.my_business_ids()));
create policy members_insert on public.members for insert to authenticated
  with check (business_id in (select private.my_business_ids_with_role('{owner}'))
           or (role = 'staff' and business_id in (select private.my_business_ids_with_role('{manager}'))));
create policy members_update on public.members for update to authenticated
  using (business_id in (select private.my_business_ids_with_role('{owner}'))
      or (role = 'staff' and business_id in (select private.my_business_ids_with_role('{manager}'))))
  with check (business_id in (select private.my_business_ids_with_role('{owner}'))
           or (role = 'staff' and business_id in (select private.my_business_ids_with_role('{manager}'))));
create policy members_delete on public.members for delete to authenticated
  using (business_id in (select private.my_business_ids_with_role('{owner}')));

-- clients: every member can find, add and edit; erasing goes through erase_client()
create policy clients_select on public.clients for select to authenticated
  using (business_id in (select private.my_business_ids()));
create policy clients_insert on public.clients for insert to authenticated
  with check (business_id in (select private.my_business_ids()));
create policy clients_update on public.clients for update to authenticated
  using (business_id in (select private.my_business_ids()))
  with check (business_id in (select private.my_business_ids()));

-- visits: members work with them; owner/manager can delete mistakes
create policy visits_select on public.visits for select to authenticated
  using (business_id in (select private.my_business_ids()));
create policy visits_insert on public.visits for insert to authenticated
  with check (business_id in (select private.my_business_ids()));
create policy visits_update on public.visits for update to authenticated
  using (business_id in (select private.my_business_ids()))
  with check (business_id in (select private.my_business_ids()));
create policy visits_delete on public.visits for delete to authenticated
  using (business_id in (select private.my_business_ids_with_role('{owner,manager}')));

-- intake links: any member can make a QR for the client in front of them
create policy intake_links_select on public.intake_links for select to authenticated
  using (business_id in (select private.my_business_ids()));
create policy intake_links_insert on public.intake_links for insert to authenticated
  with check (business_id in (select private.my_business_ids()));
create policy intake_links_update on public.intake_links for update to authenticated
  using (business_id in (select private.my_business_ids()))
  with check (business_id in (select private.my_business_ids()));

-- form_submissions: metadata readable by members; the answers column is
-- NOT granted, so answers can only be read through open_submission()
-- (which logs the access). Signed records are never updated.
create policy form_submissions_select on public.form_submissions for select to authenticated
  using (business_id in (select private.my_business_ids()));
create policy form_submissions_insert on public.form_submissions for insert to authenticated
  with check (business_id in (select private.my_business_ids()));
revoke all on public.form_submissions from authenticated;
grant select (id, business_id, branch_id, client_id, visit_id, template_version_id,
              submitted_via, submitted_at)
  on public.form_submissions to authenticated;
grant insert on public.form_submissions to authenticated;   -- staff filling a form on their own login

-- files: rows readable by members; bytes only via signed URLs from the server
create policy files_select on public.files for select to authenticated
  using (business_id in (select private.my_business_ids()));
create policy files_insert on public.files for insert to authenticated
  with check (business_id in (select private.my_business_ids()));
create policy files_delete on public.files for delete to authenticated
  using (business_id in (select private.my_business_ids_with_role('{owner,manager}')));

-- follow-up tasks: created by the trigger; members mark them sent/skipped
create policy follow_up_tasks_select on public.follow_up_tasks for select to authenticated
  using (business_id in (select private.my_business_ids()));
create policy follow_up_tasks_update on public.follow_up_tasks for update to authenticated
  using (business_id in (select private.my_business_ids()))
  with check (business_id in (select private.my_business_ids()));
revoke insert, delete on public.follow_up_tasks from authenticated;
revoke update on public.follow_up_tasks from authenticated;
grant update (status, acted_by, acted_at) on public.follow_up_tasks to authenticated;

-- access log: owners read; nobody edits or deletes; written only via functions
create policy access_log_select on public.access_log for select to authenticated
  using (business_id in (select private.my_business_ids_with_role('{owner}')));
revoke insert, update, delete, truncate on public.access_log from authenticated;

-- ---------------------------------------------------------------------
-- 13. Owner view (respects RLS of the caller)
-- ---------------------------------------------------------------------

create view public.visit_stats_daily with (security_invoker = true) as
select v.business_id,
       v.branch_id,
       v.artist_id,
       (v.visit_at at time zone b.timezone)::date                 as day,
       count(*)                                                     as visits,
       count(*) filter (where v.status = 'completed')               as completed,
       coalesce(sum(v.amount) filter (where v.status = 'completed'), 0) as amount
  from public.visits v
  join public.businesses b on b.id = v.business_id
 where v.status <> 'cancelled'
 group by 1, 2, 3, 4;
revoke all on public.visit_stats_daily from anon;

-- ---------------------------------------------------------------------
-- 14. Functions the app calls (RPC)
-- ---------------------------------------------------------------------

-- Write one access-log row for the signed-in user (use for client profile
-- views, photo downloads, exports).
create or replace function public.log_access(
  p_business_id uuid, p_action text, p_entity_type text, p_entity_id uuid,
  p_detail jsonb default '{}'::jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_business_id not in (select private.my_business_ids()) then
    raise exception 'not a member of this business' using errcode = '42501';
  end if;
  insert into public.access_log (business_id, actor_user_id, actor_member_id, action, entity_type, entity_id, detail)
  values (p_business_id, auth.uid(), private.my_member_id(p_business_id),
          p_action, p_entity_type, p_entity_id, coalesce(p_detail, '{}'::jsonb));
end $$;

-- Sign-up step: create a business and make the caller its owner.
create or replace function public.create_business(
  p_name text, p_vertical text default 'tattoo', p_owner_name text default null)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'sign in first' using errcode = '42501';
  end if;
  insert into public.businesses (name, vertical) values (p_name, p_vertical) returning id into v_id;
  insert into public.members (business_id, user_id, display_name, role)
  values (v_id, auth.uid(), coalesce(p_owner_name, p_name), 'owner');
  perform private.seed_follow_up_rules(v_id, p_vertical);
  return v_id;
end $$;

-- Default follow-up rules (the business can edit them afterwards).
create or replace function private.seed_follow_up_rules(p_business_id uuid, p_vertical text)
returns void
language sql security definer set search_path = ''
as $$
  insert into public.follow_up_rules
    (business_id, name, purpose, service_types, offset_days, message_template, requires_opt_in, sort_order)
  select p_business_id, r.name, r.purpose, r.service_types, r.offset_days, r.msg, r.opt_in, r.sort
  from (values
    ('Aftercare day 1','aftercare', null::text[], 1,
     'Hi {{first_name}}, thanks for visiting {{business_name}}! Day 1 care: wash gently twice a day with mild soap, pat dry, thin layer of the balm. Message us if anything worries you.', false, 10),
    ('Aftercare day 3','aftercare', null, 3,
     'Hi {{first_name}}, day 3 check-in from {{branch_name}}. Some peeling or itching is normal. Don''t scratch, keep it out of the sun and the sea.', false, 20),
    ('Aftercare day 7','aftercare', null, 7,
     'Hi {{first_name}}, one week in! How is it healing? Reply here with any questions.', false, 30),
    ('Review request','review', null, 2,
     'Hi {{first_name}}, we hope you love your new ink from {{artist_name}}! If you have a minute, a Google review helps us a lot: {{review_link}}', true, 40),
    ('Healed photo','healed_photo', null, 30,
     'Hi {{first_name}}, it should be fully healed now. Could you send us a photo? We''d love to see it.', true, 50)
  ) as r(name, purpose, service_types, offset_days, msg, opt_in, sort)
  where p_vertical in ('tattoo','piercing')
$$;

-- Read one submission including its answers, logging the access first.
create or replace function public.open_submission(p_submission_id uuid)
returns public.form_submissions
language plpgsql security definer set search_path = ''
as $$
declare
  v_row public.form_submissions;
begin
  select * into v_row from public.form_submissions where id = p_submission_id;
  if not found or v_row.business_id not in (select private.my_business_ids()) then
    raise exception 'submission not found' using errcode = 'P0002';
  end if;
  insert into public.access_log (business_id, actor_user_id, actor_member_id, action, entity_type, entity_id)
  values (v_row.business_id, auth.uid(), private.my_member_id(v_row.business_id),
          'view', 'form_submission', v_row.id);
  return v_row;
end $$;

-- DPDP erasure: delete a client's personal data. Visits stay (without the
-- client link or notes) so the owner's totals don't change. Returns the
-- storage paths the server must then delete from the bucket.
create or replace function public.erase_client(p_client_id uuid, p_reason text default null)
returns table (bucket text, path text)
language plpgsql security definer set search_path = ''
as $$
declare
  v_business uuid;
  v_buckets  text[];
  v_paths    text[];
begin
  select c.business_id into v_business from public.clients c where c.id = p_client_id;
  if v_business is null
     or v_business not in (select private.my_business_ids_with_role('{owner,manager}')) then
    raise exception 'client not found or not allowed' using errcode = '42501';
  end if;

  select coalesce(array_agg(f.bucket), '{}'), coalesce(array_agg(f.path), '{}')
    into v_buckets, v_paths
    from public.files f where f.client_id = p_client_id;

  update public.visits set notes = null, description = null where client_id = p_client_id;
  delete from public.files            where client_id = p_client_id;
  delete from public.form_submissions where client_id = p_client_id;
  delete from public.follow_up_tasks  where client_id = p_client_id;
  delete from public.clients          where id = p_client_id;   -- visits.client_id -> null

  insert into public.access_log (business_id, actor_user_id, actor_member_id, action, entity_type, entity_id, detail)
  values (v_business, auth.uid(), private.my_member_id(v_business), 'erase', 'client', p_client_id,
          jsonb_build_object('reason', p_reason, 'files', cardinality(v_paths)));

  return query select * from unnest(v_buckets, v_paths);
end $$;

-- Public intake: load the form for a token. Service role only (Next.js route).
create or replace function public.get_intake_form(p_token text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
           'business', jsonb_build_object('id', b.id, 'name', b.name, 'logo_path', b.logo_path,
                                          'privacy_contact_email', b.privacy_contact_email,
                                          'privacy_contact_phone', b.privacy_contact_phone),
           'branch',   jsonb_build_object('id', br.id, 'name', br.name),
           'template_version_id', v.id,
           'schema',   v.schema,
           'mode',     l.mode)
    from public.intake_links l
    join public.businesses b on b.id = l.business_id
    join public.branches br on br.id = l.branch_id
    join public.form_templates t on t.id = l.template_id
    join public.form_template_versions v on v.id = t.current_version_id
   where l.token = p_token
     and l.revoked_at is null
     and l.expires_at > now()
     and (l.mode = 'kiosk' or l.used_at is null)
     and b.plan <> 'cancelled'
$$;

-- Public intake: save a completed form. Service role only. The route has
-- already validated answers against the schema and uploaded files using
-- signed upload URLs under '<business_id>/...'.
--   p_client: {"full_name","phone","email","date_of_birth","whatsapp_opt_in","custom":{}}
--   p_files:  [{"path","kind","sensitivity","field_id","mime_type","size_bytes"}]
create or replace function public.submit_intake(
  p_token text, p_template_version_id uuid, p_client jsonb, p_answers jsonb,
  p_consent jsonb, p_files jsonb default '[]'::jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_link       public.intake_links;
  v_client_id  uuid;
  v_visit_id   uuid;
  v_sub_id     uuid;
  v_phone      text := nullif(p_client->>'phone', '');
  v_opt_in     boolean := coalesce((p_client->>'whatsapp_opt_in')::boolean, false);
  f            jsonb;
begin
  select * into v_link from public.intake_links
   where token = p_token and revoked_at is null and expires_at > now()
     and (mode = 'kiosk' or used_at is null)
   for update;
  if not found then
    raise exception 'link expired or already used' using errcode = 'P0002';
  end if;

  if not exists (select 1 from public.form_templates t
                  where t.id = v_link.template_id and t.current_version_id = p_template_version_id) then
    raise exception 'form has changed, reload it' using errcode = 'P0001';
  end if;

  if v_phone is not null then
    select id into v_client_id from public.clients
     where business_id = v_link.business_id and phone = v_phone;
  end if;

  if v_client_id is null then
    insert into public.clients (business_id, full_name, phone, email, date_of_birth, custom,
                                whatsapp_opt_in, whatsapp_opt_in_at, first_branch_id)
    values (v_link.business_id, p_client->>'full_name', v_phone, nullif(p_client->>'email',''),
            (nullif(p_client->>'date_of_birth',''))::date, coalesce(p_client->'custom','{}'::jsonb),
            v_opt_in, case when v_opt_in then now() end, v_link.branch_id)
    returning id into v_client_id;
  else
    -- Returning client: fill gaps, never overwrite what staff already recorded.
    update public.clients c set
      email          = coalesce(c.email, nullif(p_client->>'email','')),
      date_of_birth  = coalesce(c.date_of_birth, (nullif(p_client->>'date_of_birth',''))::date),
      custom         = coalesce(p_client->'custom','{}'::jsonb) || c.custom,
      whatsapp_opt_in    = v_opt_in,          -- latest choice wins (consent can be withdrawn)
      whatsapp_opt_in_at = case when v_opt_in then now() else c.whatsapp_opt_in_at end
     where c.id = v_client_id;
  end if;

  insert into public.visits (business_id, branch_id, client_id, status)
  values (v_link.business_id, v_link.branch_id, v_client_id, 'checked_in')
  returning id into v_visit_id;

  insert into public.form_submissions (business_id, branch_id, client_id, visit_id,
                                       template_version_id, answers, consent, submitted_via)
  values (v_link.business_id, v_link.branch_id, v_client_id, v_visit_id, p_template_version_id,
          p_answers, coalesce(p_consent,'{}'::jsonb),
          case v_link.mode when 'kiosk' then 'kiosk' else 'qr' end)
  returning id into v_sub_id;

  for f in select * from jsonb_array_elements(coalesce(p_files, '[]'::jsonb)) loop
    insert into public.files (business_id, client_id, visit_id, submission_id, field_id,
                              kind, sensitivity, path, mime_type, size_bytes)
    values (v_link.business_id, v_client_id, v_visit_id, v_sub_id, f->>'field_id',
            f->>'kind', coalesce(f->>'sensitivity','normal'), f->>'path',
            f->>'mime_type', (f->>'size_bytes')::int);
  end loop;

  if v_link.mode = 'single_use' then
    update public.intake_links set used_at = now() where id = v_link.id;
  end if;

  insert into public.access_log (business_id, action, entity_type, entity_id, detail)
  values (v_link.business_id, 'submit', 'form_submission', v_sub_id,
          jsonb_build_object('intake_link_id', v_link.id));

  return v_sub_id;
end $$;

-- Who may call what. Supabase grants EXECUTE to anon/authenticated by
-- default, so take it away and hand it back deliberately.
revoke execute on function public.log_access(uuid,text,text,uuid,jsonb)  from public, anon;
revoke execute on function public.create_business(text,text,text)        from public, anon;
revoke execute on function public.open_submission(uuid)                  from public, anon;
revoke execute on function public.erase_client(uuid,text)                from public, anon;
revoke execute on function public.get_intake_form(text)                  from public, anon, authenticated;
revoke execute on function public.submit_intake(text,uuid,jsonb,jsonb,jsonb,jsonb) from public, anon, authenticated;
grant  execute on function public.log_access(uuid,text,text,uuid,jsonb)  to authenticated;
grant  execute on function public.create_business(text,text,text)        to authenticated;
grant  execute on function public.open_submission(uuid)                  to authenticated;
grant  execute on function public.erase_client(uuid,text)                to authenticated;
grant  execute on function public.get_intake_form(text)                  to service_role;
grant  execute on function public.submit_intake(text,uuid,jsonb,jsonb,jsonb,jsonb) to service_role;
revoke all on function private.seed_follow_up_rules(uuid,text) from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 15. Storage buckets (private). No policies on storage.objects for
--     anon/authenticated, so only the service role (your Next.js server)
--     can read or write. The server checks membership, writes access_log,
--     then returns a signed URL valid for ~60 seconds.
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('client-files', 'client-files', false, 10485760,
   array['image/jpeg','image/png','image/webp','image/heic','application/pdf']),
  ('business-assets', 'business-assets', false, 2097152,
   array['image/jpeg','image/png','image/webp','image/svg+xml'])
on conflict (id) do nothing;
