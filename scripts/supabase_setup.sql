-- Run this once in Supabase -> SQL Editor -> New query -> Run

create table if not exists public.philibert_users (
  username text primary key,
  pass_hash text not null,
  wishlist jsonb not null default '[]'::jsonb,
  excluded jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.philibert_users enable row level security;

create or replace function public.philibert_register(
  p_username text,
  p_pass_hash text,
  p_wishlist jsonb default '[]'::jsonb,
  p_excluded jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user text := lower(trim(p_username));
begin
  if length(v_user) < 3 then
    return jsonb_build_object('ok', false, 'error', 'El usuario debe tener al menos 3 caracteres.');
  end if;
  if exists (select 1 from public.philibert_users where username = v_user) then
    return jsonb_build_object('ok', false, 'error', 'Ese usuario ya existe. Prueba iniciar sesión.');
  end if;

  insert into public.philibert_users (username, pass_hash, wishlist, excluded)
  values (v_user, p_pass_hash, coalesce(p_wishlist, '[]'::jsonb), coalesce(p_excluded, '[]'::jsonb));

  return jsonb_build_object('ok', true, 'username', v_user, 'wishlist', coalesce(p_wishlist, '[]'::jsonb), 'excluded', coalesce(p_excluded, '[]'::jsonb));
end;
$$;

create or replace function public.philibert_login(
  p_username text,
  p_pass_hash text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user text := lower(trim(p_username));
  v_row public.philibert_users%rowtype;
begin
  select * into v_row from public.philibert_users where username = v_user;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Usuario no encontrado.');
  end if;
  if v_row.pass_hash <> p_pass_hash then
    return jsonb_build_object('ok', false, 'error', 'Contraseña incorrecta.');
  end if;

  return jsonb_build_object('ok', true, 'username', v_row.username, 'wishlist', v_row.wishlist, 'excluded', v_row.excluded);
end;
$$;

create or replace function public.philibert_save_lists(
  p_username text,
  p_pass_hash text,
  p_wishlist jsonb,
  p_excluded jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user text := lower(trim(p_username));
begin
  update public.philibert_users
  set wishlist = coalesce(p_wishlist, '[]'::jsonb),
      excluded = coalesce(p_excluded, '[]'::jsonb),
      updated_at = now()
  where username = v_user and pass_hash = p_pass_hash;

  if not found then
    return jsonb_build_object('ok', false, 'error', 'Credenciales inválidas.');
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.philibert_register(text, text, jsonb, jsonb) to anon, authenticated;
grant execute on function public.philibert_login(text, text) to anon, authenticated;
grant execute on function public.philibert_save_lists(text, text, jsonb, jsonb) to anon, authenticated;
