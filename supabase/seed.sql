-- Sample data for a development database. Fake people only. Run after the migration, with the service role.
-- Creates two sign-ins you can use once you set their passwords in the Supabase dashboard (Auth > Users).
do $$
declare maya uuid := '10000000-0000-4000-8000-000000000001'; jon uuid := '10000000-0000-4000-8000-000000000002';
        acc uuid; ws uuid; b uuid; g1 uuid; g2 uuid; cs uuid; cp uuid; cd uuid; i1 uuid; i2 uuid;
begin
  insert into auth.users (id, email, raw_user_meta_data) values (maya, 'maya@studio.example', '{"name":"Maya Rivera"}'), (jon, 'jon@studio.example', '{"name":"Jon Kessler"}') on conflict do nothing;
  insert into accounts (name, plan) values ('Studio', 'free') returning id into acc;
  insert into memberships (account_id, user_id, role) values (acc, maya, 'admin'), (acc, jon, 'member');
  insert into workspaces (account_id, name) values (acc, 'Studio') returning id into ws;
  insert into boards (account_id, workspace_id, name, description, created_by) values (acc, ws, 'Q4 launch plan', 'Everything shipping before the holiday freeze.', maya) returning id into b;
  insert into groups (board_id, title, position) values (b, 'This sprint', 1) returning id into g1;
  insert into groups (board_id, title, position) values (b, 'Next up', 2) returning id into g2;
  insert into columns (board_id, type, title, position, settings) values
    (b, 'status', 'Status', 1, '{"labels":[{"id":"l-done","name":"Done","tone":"sage"},{"id":"l-work","name":"In progress","tone":"amber"},{"id":"l-block","name":"Blocked","tone":"coral"}]}') returning id into cs;
  insert into columns (board_id, type, title, position) values (b, 'people', 'Owner', 2) returning id into cp;
  insert into columns (board_id, type, title, position) values (b, 'date', 'Due', 3) returning id into cd;
  insert into items (board_id, group_id, name, position, created_by) values (b, g1, 'Finalise pricing page copy', 1, maya) returning id into i1;
  insert into items (board_id, group_id, name, position, created_by) values (b, g1, 'Record onboarding walkthrough', 2, jon) returning id into i2;
  insert into cell_values (item_id, column_id, value) values (i1, cs, '"l-done"'), (i1, cd, '"2026-11-18"'), (i2, cs, '"l-work"'), (i2, cp, to_jsonb(array[jon])), (i2, cd, '"2026-11-27"');
end $$;
