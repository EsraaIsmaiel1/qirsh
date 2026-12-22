-- =============================================================================
-- Account security: email changes and two-factor sign-in
-- =============================================================================
-- 1. profiles.email (used by find_recipient) follows the login email when the
--    user confirms a change.
-- 2. With a verified two-factor (TOTP) factor, the session must have passed it
--    (JWT aal = aal2) before verify_pin hands out a payment token or reset_pin
--    runs. Every money movement needs that token, so a stolen password alone
--    can't move money. Reading your own data still works at aal1.
-- =============================================================================

create or replace function public.sync_profile_email()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = lower(new.email) where id = new.id;
  return new;
end;
$$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email and new.email is not null)
  execute function public.sync_profile_email();

-- True when the session passed two-factor, or the user hasn't turned it on.
create or replace function public.mfa_satisfied()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
      or not exists (
        select 1 from auth.mfa_factors f
         where f.user_id = auth.uid() and f.status = 'verified'
      );
$$;

create or replace function public.verify_pin(p_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid      uuid := auth.uid();
  v_check    jsonb;
  v_settings record;
  v_token    text;
  v_expires  timestamptz;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not public.mfa_satisfied() then raise exception 'mfa_required'; end if;

  v_check := public._check_pin(v_uid, p_pin);
  if not (v_check ->> 'ok')::boolean then
    return v_check;
  end if;

  select * into v_settings from public.pin_settings();
  v_token   := encode(extensions.gen_random_bytes(32), 'hex');
  v_expires := now() + make_interval(secs => v_settings.token_ttl_seconds);

  delete from public.auth_challenges
   where user_id = v_uid and (expires_at < now() or used_at is not null);

  insert into public.auth_challenges (token_hash, user_id, expires_at)
  values (encode(extensions.digest(v_token, 'sha256'), 'hex'), v_uid, v_expires);

  return jsonb_build_object('ok', true, 'token', v_token, 'expires_at', v_expires);
end;
$$;

create or replace function public.reset_pin(p_new_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid         uuid := auth.uid();
  v_password_at timestamptz;
begin
  if v_uid is null then raise exception 'not_authenticated'; end if;
  if not public.mfa_satisfied() then raise exception 'mfa_required'; end if;

  select max(to_timestamp((a ->> 'timestamp')::bigint)) into v_password_at
    from jsonb_array_elements(coalesce(auth.jwt() -> 'amr', '[]'::jsonb)) a
   where a ->> 'method' = 'password';

  if v_password_at is null or v_password_at < now() - interval '5 minutes' then
    raise exception 'reauth_required';
  end if;

  if public.pin_is_weak(p_new_pin) then raise exception 'pin_too_weak'; end if;

  insert into public.user_security (user_id, pin_hash, failed_attempts, locked_until, pin_updated_at)
  values (v_uid, extensions.crypt(p_new_pin, extensions.gen_salt('bf', 10)), 0, null, now())
  on conflict (user_id) do update
    set pin_hash = excluded.pin_hash,
        failed_attempts = 0,
        locked_until = null,
        pin_updated_at = now();

  delete from public.auth_challenges where user_id = v_uid;

  return jsonb_build_object('ok', true);
end;
$$;

revoke execute on function public.sync_profile_email() from public, anon, authenticated;
revoke execute on function public.mfa_satisfied() from public, anon, authenticated;
