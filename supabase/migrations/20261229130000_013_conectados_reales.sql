-- 013 · "Conectados" cuenta la actividad real (spec 011).
-- Antes solo miraba auth.sessions, que se renueva más o menos cada hora: quien llevaba más de 15 minutos usando la app
-- salía como desconectado. Ahora mi_estado(), que la app abierta ya llama cada 5 minutos, apunta la última actividad.
-- Va en el servidor: funciona sin actualizar la app y no añade peticiones.
create or replace function public.mi_estado()
returns jsonb language plpgsql volatile security invoker set search_path = '' as $$
declare
  v_sesion boolean := public.mi_sesion_vigente();
begin
  if v_sesion then
    -- Como mucho una escritura cada 4 minutos; también corrige una hora futura puesta por un móvil mal en hora.
    update public.perfiles p set ultimo_acceso = now()
     where p.id = (select auth.uid()) and p.activo
       and (p.ultimo_acceso is null or p.ultimo_acceso < now() - interval '4 minutes' or p.ultimo_acceso > now());
  end if;
  return jsonb_build_object(
    'cuenta', coalesce(
      (select case when p.activo then 'activa' else 'desactivada' end
       from public.perfiles p where p.id = (select auth.uid())),
      'eliminada'),
    'sesion', v_sesion);
end;
$$;
revoke all on function public.mi_estado() from public, anon;
grant execute on function public.mi_estado() to authenticated;

-- Conectado = sesión abierta y actividad en los últimos 15 minutos.
-- Los usuarios sin "invitado por" cuentan como directos del principal que mira el panel.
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
          and greatest(coalesce(s.refreshed_at::timestamptz, s.updated_at, s.created_at), u.ultimo_acceso)
            > now() - interval '15 minutes'))::int
    from public.perfiles a
    left join public.perfiles u on u.rol = 'usuario'
      and (u.invitado_por = a.id or (u.invitado_por is null and a.id = (select auth.uid())))
    where a.rol = 'admin'
    group by a.id
    order by a.principal desc, a.email;
end;
$$;
revoke all on function public.resumen_admins() from public, anon;
grant execute on function public.resumen_admins() to authenticated;
