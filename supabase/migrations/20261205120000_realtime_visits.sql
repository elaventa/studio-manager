-- =====================================================================
-- Studio Manager: migration 004, live updates for the Today board
--
-- Lets signed-in staff receive changes to visits as they happen (Supabase
-- Realtime). Row-level security still applies: each device only hears
-- about visits of its own business.
-- =====================================================================

do $$
begin
  if not exists (
    select 1 from pg_publication_tables
     where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'visits'
  ) then
    alter publication supabase_realtime add table public.visits;
  end if;
end $$;
