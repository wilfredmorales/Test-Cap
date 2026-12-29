-- 015 · Incidencias (spec 013).
create table public.incidencias (
  ticket text primary key check (ticket ~ '^\d{12}(-\d+)?$'), -- AAAAMMDDHHMM, hora de España
  creada timestamptz not null default now(),
  ultima timestamptz not null default now(),
  veces int not null default 1,
  tipo text not null check (tipo in ('ayuda','arranque','preguntas','codigo','servidor','datos','login','enlace','sesion','red')),
  mensaje text not null check (length(mensaje) <= 1000),
  detalle text check (length(detalle) <= 2000),
  contacto text check (length(contacto) <= 200),
  pantalla text check (length(pantalla) <= 40),
  app_version int,
  dispositivo text check (length(dispositivo) <= 300),
  user_id uuid references public.perfiles(id) on delete cascade,
  estado text not null default 'abierta' check (estado in ('abierta','resuelta')),
  huella text not null,
  ventana timestamptz not null default now(), -- inicio de la cuenta de repeticiones en 10 min
  veces_ventana int not null default 1,
  avisada timestamptz
);
create index incidencias_huella on public.incidencias (huella) where estado = 'abierta';
create index incidencias_usuario on public.incidencias (user_id);
create index incidencias_ultima on public.incidencias (ultima desc);

alter table public.incidencias enable row level security;
revoke all on public.incidencias from public, anon, authenticated;
grant select on public.incidencias to authenticated;
grant update (estado) on public.incidencias to authenticated;
grant all on public.incidencias to service_role;
create policy incidencias_ver on public.incidencias for select to authenticated
  using ((select privado.es_principal()));
create policy incidencias_editar on public.incidencias for update to authenticated
  using ((select privado.es_principal())) with check ((select privado.es_principal()));

-- Límite de envíos. "origen" es una huella de la IP, no la IP. Sin políticas: nadie la lee por la API.
create table privado.incidencias_limite (
  id bigint generated always as identity primary key,
  origen text not null,
  con_sesion boolean not null,
  cuando timestamptz not null default now(),
  aviso_tope boolean not null default false
);
create index incidencias_limite_cuando on privado.incidencias_limite (cuando);
alter table privado.incidencias_limite enable row level security;
revoke all on privado.incidencias_limite from public, anon, authenticated;

-- Guarda o agrupa una incidencia y dice si hay que avisar. Solo la llama la función "incidencias".
create function public.registrar_incidencia(
  p_origen text, p_tipo text, p_mensaje text, p_detalle text, p_contacto text,
  p_pantalla text, p_app_version int, p_dispositivo text, p_user uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  ahora timestamptz := clock_timestamp();
  sesion boolean := p_user is not null;
  tope int := case when p_user is not null then 1000 else 300 end;
  hoy int; n int := 1; llega_tope boolean; base text; t text; huella_ text; i public.incidencias; avisar boolean;
begin
  perform pg_advisory_xact_lock(hashtext('registrar_incidencia'));
  delete from privado.incidencias_limite where cuando < ahora - interval '24 hours';
  delete from public.incidencias where ultima < ahora - interval '90 days';

  select count(*) into hoy from privado.incidencias_limite where con_sesion = sesion;
  if hoy >= tope or (select count(*) from privado.incidencias_limite
                     where origen = p_origen and cuando > ahora - interval '10 minutes') >= 20 then
    return jsonb_build_object('aceptada', false);
  end if;
  -- El aviso de tope sale una vez cada 24 h.
  llega_tope := hoy + 1 = tope and not exists (select 1 from privado.incidencias_limite where con_sesion = sesion and aviso_tope);
  insert into privado.incidencias_limite (origen, con_sesion, cuando, aviso_tope) values (p_origen, sesion, ahora, llega_tope);

  -- Mismo tipo, pantalla y mensaje (sin contar los números) = el mismo fallo. La ayuda nunca se agrupa.
  huella_ := case when p_tipo = 'ayuda' then gen_random_uuid()::text
    else md5(p_tipo || '|' || coalesce(p_pantalla, '') || '|' || regexp_replace(lower(p_mensaje), '\d+', '#', 'g')) end;

  update public.incidencias set veces = veces + 1, ultima = ahora,
      veces_ventana = case when ventana > ahora - interval '10 minutes' then veces_ventana + 1 else 1 end,
      ventana = case when ventana > ahora - interval '10 minutes' then ventana else ahora end,
      app_version = coalesce(p_app_version, app_version)
    where ticket = (select x.ticket from public.incidencias x where x.huella = huella_ and x.estado = 'abierta' limit 1)
    returning * into i;

  if not found then
    base := to_char(ahora at time zone 'Europe/Madrid', 'YYYYMMDDHH24MI');
    t := base;
    while exists (select 1 from public.incidencias where ticket = t) loop n := n + 1; t := base || '-' || n; end loop;
    insert into public.incidencias (ticket, creada, ultima, ventana, tipo, mensaje, detalle, contacto, pantalla, app_version, dispositivo, user_id, huella)
      values (t, ahora, ahora, ahora, p_tipo, p_mensaje, p_detalle, p_contacto, p_pantalla, p_app_version, p_dispositivo, p_user, huella_)
      returning * into i;
  end if;

  avisar := (i.avisada is null or i.avisada < ahora - interval '1 hour') and case
    when p_tipo = 'red' then false
    when p_tipo in ('login', 'enlace', 'sesion') then i.veces_ventana >= 3
    else true end
    -- Como mucho 15 avisos por hora de cada grupo, para que nadie pueda inundar Telegram. Se guardan igual.
    and (select count(*) from public.incidencias x where x.avisada > ahora - interval '1 hour' and (x.user_id is not null) = sesion) < 15;
  if avisar then update public.incidencias set avisada = ahora where ticket = i.ticket; end if;
  return jsonb_build_object('aceptada', true, 'ticket', i.ticket, 'veces', i.veces, 'avisar', avisar, 'tope', llega_tope);
end;
$$;
revoke all on function public.registrar_incidencia(text, text, text, text, text, text, int, text, uuid) from public, anon, authenticated;
grant execute on function public.registrar_incidencia(text, text, text, text, text, text, int, text, uuid) to service_role;
