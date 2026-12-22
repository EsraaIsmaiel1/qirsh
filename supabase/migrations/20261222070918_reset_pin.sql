-- =============================================================================
-- Forgot PIN: set a new payment PIN after re-entering the account password
-- =============================================================================
-- The app signs in again with the password, then calls reset_pin(). The JWT's
-- amr claim records when the password was last checked; the reset is only
-- allowed within 5 minutes of that, so a stolen session alone can't reset it.
-- The reset also clears the wrong-PIN lock and burns open payment tokens.
-- =============================================================================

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

revoke execute on function public.reset_pin(text) from public, anon;
grant execute on function public.reset_pin(text) to authenticated;
