-- 014 · Invitaciones pendientes (spec 012).
-- alta_completada = cuándo creó la persona su propia contraseña. Vacía en un invitado = invitación pendiente.
-- La apunta la base de datos, no la app: nadie con sesión puede escribirla.
alter table public.perfiles add column alta_completada timestamptz;
grant select (alta_completada) on public.perfiles to authenticated; -- solo lectura; RLS limita las filas

-- Quien ya ha entrado en la app tiene contraseña: la pantalla de entrada se la exige antes.
update public.perfiles set alta_completada = coalesce(ultimo_acceso, creado) where ultimo_acceso is not null;

-- Al aceptar una invitación, Supabase Auth guarda una contraseña provisional ANTES de confirmar el correo.
-- Por eso solo cuenta un cambio de contraseña con el correo ya confirmado: ese lo hace la persona.
create function privado.marcar_alta_completada()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.perfiles set alta_completada = now() where id = new.id and alta_completada is null;
  return new;
end;
$$;
revoke all on function privado.marcar_alta_completada() from public, anon, authenticated;

create trigger al_crear_clave after update of encrypted_password on auth.users
  for each row when (old.email_confirmed_at is not null
    and new.encrypted_password is distinct from old.encrypted_password
    and coalesce(new.encrypted_password, '') <> '')
  execute function privado.marcar_alta_completada();
