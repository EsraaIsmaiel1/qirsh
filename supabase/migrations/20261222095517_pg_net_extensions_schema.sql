-- pg_net belongs in the extensions schema, not public. It can't be moved, so it is
-- re-created; its functions stay in the net schema, so the push trigger is unaffected.
drop extension if exists pg_net;
create extension pg_net with schema extensions;
