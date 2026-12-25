-- 012 · Estado de la cuenta en una sola petición (spec 010).
-- Sustituye en la app a tres peticiones: getUser + perfiles + mi_sesion_vigente().
-- SECURITY INVOKER: perfiles se lee con RLS; auth.sessions, solo a través de mi_sesion_vigente().
create or replace function public.mi_estado()
returns jsonb language sql stable security invoker set search_path = '' as $$
  select jsonb_build_object(
    'cuenta', coalesce(
      (select case when p.activo then 'activa' else 'desactivada' end
       from public.perfiles p where p.id = (select auth.uid())),
      'eliminada'),
    'sesion', public.mi_sesion_vigente());
$$;
revoke all on function public.mi_estado() from public, anon;
grant execute on function public.mi_estado() to authenticated;
