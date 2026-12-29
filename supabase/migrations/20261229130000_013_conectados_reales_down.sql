-- Reversión de 013: vuelve a las versiones de 012 (mi_estado) y 011 (resumen_admins)
create or replace function public.mi_estado()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'cuenta', coalesce(
      (select case when p.activo then 'activa' else 'desactivada' end
       from public.perfiles p where p.id = (select auth.uid())),
      'eliminada'),
    'sesion', public.mi_sesion_vigente());
$$;

create or replace function public.resumen_admins()
returns table (admin_id uuid, email text, nombre text, principal boolean, activo boolean,
               usuarios int, en_prueba int, con_acceso int, desactivados int, sin_revisar int, conectados int)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select privado.es_principal()) then raise exception 'Solo el administrador principal'; end if;
  return query
    select a.id, a.email, a.nombre, a.principal, a.activo,
      count(u.id)::int,
      count(u.id) filter (where u.activo and not exists (
        select 1 from public.compras c where c.user_id = u.id and c.estado = 'activa'
          and (c.hasta is null or c.hasta > now())))::int,
      count(u.id) filter (where u.activo and exists (
        select 1 from public.compras c where c.user_id = u.id and c.estado = 'activa'
          and (c.hasta is null or c.hasta > now())))::int,
      count(u.id) filter (where not u.activo)::int,
      count(u.id) filter (where u.revision = 'pendiente')::int,
      count(u.id) filter (where exists (
        select 1 from auth.sessions s where s.user_id = u.id
          and coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at) > now() - interval '15 minutes'))::int
    from public.perfiles a
    left join public.perfiles u on u.invitado_por = a.id and u.rol = 'usuario'
    where a.rol = 'admin'
    group by a.id
    order by a.principal desc, a.email;
end;
$$;
