-- Reversión de 014. Antes hay que volver a la app anterior: la nueva lee alta_completada en la lista de usuarios.
drop trigger if exists al_crear_clave on auth.users;
drop function if exists privado.marcar_alta_completada();
alter table public.perfiles drop column if exists alta_completada;
