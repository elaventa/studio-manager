-- =====================================================================
-- Studio Manager: migration 002, public intake form
--
-- Why: the first version of submit_intake() could not
--   * copy answers onto the visit (artist, service, description, amount),
--   * store the client's gender,
--   * let the app choose file ids, which the answers need to point at
--     ({ "file_id": "..." }) before the files rows exist.
-- It also returns more from get_intake_form() (link id, time zone, expiry)
-- so the server can build upload paths and today's date.
--
-- Run once in the Supabase SQL editor (or `npx supabase db push`).
-- =====================================================================

-- 1. get_intake_form: same signature, more fields. Grants are kept.
create or replace function public.get_intake_form(p_token text)
returns jsonb
language sql stable security definer set search_path = ''
as $$
  select jsonb_build_object(
           'link_id',  l.id,
           'mode',     l.mode,
           'expires_at', l.expires_at,
           'business', jsonb_build_object('id', b.id, 'name', b.name, 'logo_path', b.logo_path,
                                          'timezone', b.timezone,
                                          'privacy_contact_name',  b.privacy_contact_name,
                                          'privacy_contact_email', b.privacy_contact_email,
                                          'privacy_contact_phone', b.privacy_contact_phone),
           'branch',   jsonb_build_object('id', br.id, 'name', br.name),
           'template_version_id', v.id,
           'schema',   v.schema)
    from public.intake_links l
    join public.businesses b on b.id = l.business_id
    join public.branches br on br.id = l.branch_id and br.active
    join public.form_templates t on t.id = l.template_id and not t.archived
    join public.form_template_versions v on v.id = t.current_version_id
   where l.token = p_token
     and l.revoked_at is null
     and l.expires_at > now()
     and (l.mode = 'kiosk' or l.used_at is null)
     and b.plan <> 'cancelled'
$$;

-- 2. submit_intake: new signature (adds p_visit), so drop the old one.
drop function if exists public.submit_intake(text, uuid, jsonb, jsonb, jsonb, jsonb);

--   p_client: {"full_name","phone","email","date_of_birth","gender","whatsapp_opt_in","custom":{}}
--   p_visit:  {"artist_id","service_type","description","amount"}   (all optional)
--   p_files:  [{"id","path","kind","sensitivity","field_id","mime_type","size_bytes"}]
--             path must be '<business_id>/intake/<link_id>/...'
create function public.submit_intake(
  p_token text, p_template_version_id uuid, p_client jsonb, p_visit jsonb,
  p_answers jsonb, p_consent jsonb, p_files jsonb default '[]'::jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_link       public.intake_links;
  v_client_id  uuid;
  v_visit_id   uuid;
  v_sub_id     uuid;
  v_name       text := nullif(trim(p_client->>'full_name'), '');
  v_phone      text := nullif(p_client->>'phone', '');
  v_opt_in     boolean := coalesce((p_client->>'whatsapp_opt_in')::boolean, false);
  v_prefix     text;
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

  if v_name is null then
    raise exception 'full_name is required' using errcode = '22023';
  end if;

  -- Files must have been uploaded through this link's folder.
  v_prefix := v_link.business_id::text || '/intake/' || v_link.id::text || '/';
  for f in select * from jsonb_array_elements(coalesce(p_files, '[]'::jsonb)) loop
    if left(f->>'path', length(v_prefix)) <> v_prefix then
      raise exception 'file path outside this form' using errcode = '22023';
    end if;
  end loop;

  if v_phone is not null then
    select id into v_client_id from public.clients
     where business_id = v_link.business_id and phone = v_phone;
  end if;

  if v_client_id is null then
    insert into public.clients (business_id, full_name, phone, email, date_of_birth, gender, custom,
                                whatsapp_opt_in, whatsapp_opt_in_at, first_branch_id)
    values (v_link.business_id, v_name, v_phone, nullif(p_client->>'email',''),
            (nullif(p_client->>'date_of_birth',''))::date, nullif(p_client->>'gender',''),
            coalesce(p_client->'custom','{}'::jsonb),
            v_opt_in, case when v_opt_in then now() end, v_link.branch_id)
    returning id into v_client_id;
  else
    -- Returning client: fill gaps, never overwrite what staff already recorded.
    update public.clients c set
      email          = coalesce(c.email, nullif(p_client->>'email','')),
      date_of_birth  = coalesce(c.date_of_birth, (nullif(p_client->>'date_of_birth',''))::date),
      gender         = coalesce(c.gender, nullif(p_client->>'gender','')),
      custom         = coalesce(p_client->'custom','{}'::jsonb) || c.custom,
      whatsapp_opt_in    = v_opt_in,          -- latest choice wins (consent can be withdrawn)
      whatsapp_opt_in_at = case when v_opt_in then now() else c.whatsapp_opt_in_at end
     where c.id = v_client_id;
  end if;

  insert into public.visits (business_id, branch_id, client_id, status,
                             artist_id, service_type, description, amount)
  values (v_link.business_id, v_link.branch_id, v_client_id, 'checked_in',
          (nullif(p_visit->>'artist_id',''))::uuid,
          nullif(p_visit->>'service_type',''),
          nullif(p_visit->>'description',''),
          (nullif(p_visit->>'amount',''))::numeric)
  returning id into v_visit_id;

  insert into public.form_submissions (business_id, branch_id, client_id, visit_id,
                                       template_version_id, answers, consent, submitted_via)
  values (v_link.business_id, v_link.branch_id, v_client_id, v_visit_id, p_template_version_id,
          p_answers, coalesce(p_consent,'{}'::jsonb),
          case v_link.mode when 'kiosk' then 'kiosk' else 'qr' end)
  returning id into v_sub_id;

  for f in select * from jsonb_array_elements(coalesce(p_files, '[]'::jsonb)) loop
    insert into public.files (id, business_id, client_id, visit_id, submission_id, field_id,
                              kind, sensitivity, path, mime_type, size_bytes)
    values (coalesce((f->>'id')::uuid, gen_random_uuid()),
            v_link.business_id, v_client_id, v_visit_id, v_sub_id, f->>'field_id',
            f->>'kind', coalesce(f->>'sensitivity','normal'), f->>'path',
            f->>'mime_type', (f->>'size_bytes')::int);
  end loop;

  if v_link.mode = 'single_use' then
    update public.intake_links set used_at = now() where id = v_link.id;
  end if;

  insert into public.access_log (business_id, action, entity_type, entity_id, detail)
  values (v_link.business_id, 'submit', 'form_submission', v_sub_id,
          jsonb_build_object('intake_link_id', v_link.id, 'files', jsonb_array_length(coalesce(p_files,'[]'::jsonb))));

  return v_sub_id;
end $$;

revoke execute on function public.submit_intake(text,uuid,jsonb,jsonb,jsonb,jsonb,jsonb) from public, anon, authenticated;
grant  execute on function public.submit_intake(text,uuid,jsonb,jsonb,jsonb,jsonb,jsonb) to service_role;

-- Tell the API to pick up the new function signature.
notify pgrst, 'reload schema';
