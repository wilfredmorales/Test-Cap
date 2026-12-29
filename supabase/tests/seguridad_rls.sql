-- Batería de pruebas de seguridad (RLS, permisos, RPC) — Test CAP
-- Uso: ejecutar entero en el editor SQL de Supabase (o con execute_sql).
-- No deja datos: siempre termina con una excepción que deshace la transacción.
-- La última línea del error dice "RESUMEN: N PASA, M FALLA" seguido del detalle.
do $$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); adm uuid := gen_random_uuid();
  s1 uuid := gen_random_uuid(); s2 uuid := gen_random_uuid(); s3 uuid := gen_random_uuid(); s4 uuid := gen_random_uuid();
  sec uuid := gen_random_uuid(); inv uuid := gen_random_uuid(); s5 uuid := gen_random_uuid(); s6 uuid := gen_random_uuid();
  rb bigint; n int; ok int := 0; ko int := 0; det text := '';
begin
  -- Preparación (como sistema). Para probar "último admin", el resto de admins pasan a usuario
  -- dentro de esta transacción, que se deshace al final.
  insert into auth.users (id, email, raw_user_meta_data, aud, role) values
    (a,   'usuario-a@test.local', '{"nombre":"A","rol":"admin","is_admin":true}', 'authenticated', 'authenticated'),
    (b,   'usuario-b@test.local', '{"nombre":"B"}', 'authenticated', 'authenticated'),
    (adm, 'admin@test.local',     '{"nombre":"Adm"}', 'authenticated', 'authenticated');
  update public.perfiles set rol = 'admin', principal = true where id = adm;
  -- Antes se separa a los admins de quien los invitó: al degradar a un admin, un disparador actualiza a sus
  -- invitados, y si uno de ellos se degrada en la misma orden Postgres la corta (error 27000).
  update public.perfiles set invitado_por = null where rol = 'admin' and invitado_por is not null;
  update public.perfiles set rol = 'usuario', principal = false where rol = 'admin' and id <> adm;
  insert into public.resultados (user_id, tipo, modo, preguntas, correctas, falladas, blanco, puntos, porcentaje, aprobado, id_cliente)
    values (b, 'viajeros', 'examen', 10, 5, 5, 0, 2.5, 25, false, gen_random_uuid()) returning id into rb;

  -- S01: los metadatos del registro no conceden rol
  select count(*) into n from public.perfiles where id = a and rol = 'usuario';
  if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S01 metadata concede rol]'; end if;

  -- ===== Anónimo =====
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  set local role anon;
  begin perform 1 from public.perfiles limit 1; ko := ko + 1; det := det || ' [FALLA S02 anon lee perfiles]'; exception when insufficient_privilege then ok := ok + 1; end;
  begin perform 1 from public.resultados limit 1; ko := ko + 1; det := det || ' [FALLA S03 anon lee resultados]'; exception when insufficient_privilege then ok := ok + 1; end;
  begin perform 1 from public.banco_versiones limit 1; ko := ko + 1; det := det || ' [FALLA S04 anon lee versiones]'; exception when insufficient_privilege then ok := ok + 1; end;
  begin insert into public.resultados (user_id, tipo, modo, preguntas, correctas, falladas, blanco, puntos, porcentaje, aprobado, id_cliente)
          values (b, 'viajeros', 'examen', 1, 1, 0, 0, 1, 100, true, gen_random_uuid());
        ko := ko + 1; det := det || ' [FALLA S05 anon inserta]'; exception when insufficient_privilege then ok := ok + 1; end;
  begin perform public.estadisticas_admin(); ko := ko + 1; det := det || ' [FALLA S06 anon RPC]'; exception when others then ok := ok + 1; end;
  reset role;

  -- ===== Usuario A (con metadata manipulada que dice ser admin) =====
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated',
    'user_metadata', json_build_object('rol', 'admin', 'is_admin', true))::text, true);
  set local role authenticated;
  select count(*) into n from public.perfiles;            if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S07 A ve ' || n || ' perfiles]'; end if;
  select count(*) into n from public.resultados where user_id = b; if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S08 A ve resultados de B]'; end if;
  select count(*) into n from public.banco_versiones;     if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S09 A ve versiones]'; end if;
  update public.perfiles set nombre = 'x' where id = b; get diagnostics n = row_count;
  if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S10 A edita perfil de B]'; end if;
  begin update public.perfiles set rol = 'admin' where id = a; ko := ko + 1; det := det || ' [FALLA S11 A se hace admin]'; exception when others then ok := ok + 1; end;
  begin update public.perfiles set id = b where id = a; ko := ko + 1; det := det || ' [FALLA S12 A cambia su id]'; exception when others then ok := ok + 1; end;
  begin update public.perfiles set email = 'robo@x.com' where id = a; ko := ko + 1; det := det || ' [FALLA S13 A cambia email]'; exception when others then ok := ok + 1; end;
  begin insert into public.resultados (user_id, tipo, modo, preguntas, correctas, falladas, blanco, puntos, porcentaje, aprobado, id_cliente)
          values (b, 'mercancias', 'examen', 1, 1, 0, 0, 1, 100, true, gen_random_uuid());
        ko := ko + 1; det := det || ' [FALLA S14 A inserta como B]'; exception when others then ok := ok + 1; end;
  begin update public.resultados set aprobado = true where id = rb; ko := ko + 1; det := det || ' [FALLA S15 A modifica resultados]'; exception when insufficient_privilege then ok := ok + 1; end;
  begin delete from public.resultados where id = rb; ko := ko + 1; det := det || ' [FALLA S16 A borra resultados]'; exception when insufficient_privilege then ok := ok + 1; end;
  begin perform public.estadisticas_admin(); ko := ko + 1; det := det || ' [FALLA S17 A RPC admin]'; exception when others then ok := ok + 1; end;
  begin insert into public.banco_versiones (version, archivo, total) values ('aaaaaaaaaaaa', 'x.zip', 200); ko := ko + 1; det := det || ' [FALLA S18 A inserta versiones]'; exception when insufficient_privilege then ok := ok + 1; end;
  begin perform privado.crear_perfil(); ko := ko + 1; det := det || ' [FALLA S19 A llama trigger]'; exception when others then ok := ok + 1; end;
  -- S20 (integridad, parche H7): resultado con fecha falsa debe rechazarse
  begin insert into public.resultados (tipo, modo, preguntas, correctas, falladas, blanco, puntos, porcentaje, aprobado, id_cliente, creado)
          values ('mercancias', 'examen', 100, 100, 0, 0, 100, 100, true, gen_random_uuid(), '2020-01-01');
        ko := ko + 1; det := det || ' [FALLA S20 A fija la fecha de su resultado (H7)]'; exception when others then ok := ok + 1; end;
  -- S21 (integridad, parche H7): porcentaje fuera de rango debe rechazarse
  begin insert into public.resultados (tipo, modo, preguntas, correctas, falladas, blanco, puntos, porcentaje, aprobado, id_cliente)
          values ('mercancias', 'examen', 100, 100, 0, 0, 100, 9999, true, gen_random_uuid());
        ko := ko + 1; det := det || ' [FALLA S21 porcentaje 9999 aceptado (H7)]'; exception when others then ok := ok + 1; end;
  -- S21b (compatibilidad): el insert que hace la app debe seguir funcionando
  begin insert into public.resultados (tipo, modo, preguntas, correctas, falladas, blanco, puntos, porcentaje, aprobado, duracion_seg, version_banco, id_cliente)
          values ('mercancias', 'examen', 100, 70, 20, 10, 60, 60, true, 3600, '584b27e6e98f', gen_random_uuid());
        ok := ok + 1; exception when others then ko := ko + 1; det := det || ' [FALLA S21b insert normal de la app: ' || sqlerrm || ']'; end;
  reset role;

  -- ===== Usuario B desactivado =====
  update public.perfiles set activo = false where id = b;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin insert into public.resultados (tipo, modo, preguntas, correctas, falladas, blanco, puntos, porcentaje, aprobado, id_cliente)
          values ('viajeros', 'examen', 1, 1, 0, 0, 1, 100, true, gen_random_uuid());
        ko := ko + 1; det := det || ' [FALLA S22 desactivado guarda]'; exception when others then ok := ok + 1; end;
  begin update public.perfiles set activo = true where id = b; ko := ko + 1; det := det || ' [FALLA S23 desactivado se reactiva]'; exception when others then ok := ok + 1; end;
  reset role;

  -- ===== Administrador =====
  -- S31-S32 (spec 003, fase B): un admin SIN verificación en dos pasos (aal1) no es admin
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
  select count(*) into n from public.perfiles where id in (a, b, adm);
  if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S31 admin aal1 ve ' || n || ' perfiles]'; end if;
  begin perform public.estadisticas_admin(); ko := ko + 1; det := det || ' [FALLA S32 admin aal1 usa RPC admin]'; exception when others then ok := ok + 1; end;
  reset role;

  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  select count(*) into n from public.perfiles where id in (a, b, adm); if n = 3 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S24 admin no ve perfiles]'; end if;
  begin delete from public.perfiles where id = b; ko := ko + 1; det := det || ' [FALLA S25 admin borra perfil por API]'; exception when insufficient_privilege then ok := ok + 1; end;
  begin update public.resultados set aprobado = true where id = rb; ko := ko + 1; det := det || ' [FALLA S26 admin modifica resultados]'; exception when insufficient_privilege then ok := ok + 1; end;
  begin update public.perfiles set rol = 'usuario' where id = adm; ko := ko + 1; det := det || ' [FALLA S27 último admin se degrada]'; exception when others then ok := ok + 1; end;
  begin update public.perfiles set activo = false where id = adm; ko := ko + 1; det := det || ' [FALLA S28 último admin se desactiva]'; exception when others then ok := ok + 1; end;
  update public.perfiles set rol = 'admin' where id = a; get diagnostics n = row_count;
  if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S29 admin no puede promover]'; end if;
  reset role;

  -- ===== S33 (migración 007): las Edge Functions (service_role) pueden desactivar y cambiar rol =====
  set local role service_role;
  begin
    update public.perfiles set activo = false where id = b; update public.perfiles set rol = 'admin' where id = b;
    update public.perfiles set rol = 'usuario', activo = true where id = b;
    ok := ok + 1;
  exception when others then ko := ko + 1; det := det || ' [FALLA S33 la función no puede desactivar: ' || sqlerrm || ']'; end;
  reset role;

  -- ===== S34-S35: nunca quedan cero administradores activos, tampoco desde las Edge Functions =====
  set local role service_role;
  update public.perfiles set rol = 'usuario' where id = a; -- S29 lo hizo admin: "adm" vuelve a ser el único
  begin update public.perfiles set rol = 'usuario' where id = adm; ko := ko + 1; det := det || ' [FALLA S34 service_role quita el rol al último admin]';
  exception when others then ok := ok + 1; end;
  reset role;
  -- S35 (migración 008): como sistema (así borra Supabase Auth), borrar la cuenta del último admin falla
  begin delete from auth.users where id = adm; ko := ko + 1; det := det || ' [FALLA S35 se borró la cuenta del último admin (008)]';
  exception when check_violation then ok := ok + 1; end;

  -- ===== S36-S47 (migración 009): acceso por periodo y banco privado =====
  -- B (usuario normal, activo) sin compras
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.banco_completo; if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S36 sin pagar lee el banco completo]'; end if;
  select count(*) into n from public.banco_muestra where activo; if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S37 sin pagar no ve la muestra]'; end if;
  if not (public.mi_acceso() ->> 'completo')::boolean then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S38 mi_acceso da acceso sin compra]'; end if;
  begin insert into public.compras (user_id, origen, creado_por) values (b, 'admin', b); ko := ko + 1; det := det || ' [FALLA S39 usuario se regala acceso]'; exception when others then ok := ok + 1; end;
  begin insert into public.compras (user_id, origen, pedido, hasta) values (b, 'pago', 'falso', now() + interval '1 year'); ko := ko + 1; det := det || ' [FALLA S40 usuario inventa un pago]'; exception when others then ok := ok + 1; end;
  begin perform public.publicar_banco('{"version":"aaaaaaaaaaaa"}'::jsonb); ko := ko + 1; det := det || ' [FALLA S41 usuario publica banco]'; exception when others then ok := ok + 1; end;
  begin update public.banco_muestra set datos = '{}'::jsonb; get diagnostics n = row_count; if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S42 usuario cambia la muestra]'; end if; exception when others then ok := ok + 1; end;
  reset role;
  -- Anónimo no ve ni la muestra
  set local role anon;
  begin perform 1 from public.banco_muestra limit 1; ko := ko + 1; det := det || ' [FALLA S43 anon lee la muestra]'; exception when insufficient_privilege then ok := ok + 1; end;
  reset role;
  -- El admin (aal2) da acceso a B
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  insert into public.compras (user_id, origen, hasta, nota, creado_por) values (b, 'admin', now() + interval '6 months', 'prueba', adm);
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.banco_completo where activo; if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S44 con acceso no ve el banco completo]'; end if;
  reset role;
  -- El admin quita el acceso
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  update public.compras set estado = 'revocada' where user_id = b and estado = 'activa';
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.banco_completo; if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S45 acceso revocado sigue viendo el banco]'; end if;
  reset role;
  -- Compra caducada no da acceso
  insert into public.compras (user_id, origen, pedido, desde, hasta) values (b, 'pago', 'caducada-1', now() - interval '2 days', now() - interval '1 day');
  set local role authenticated;
  select count(*) into n from public.banco_completo; if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S46 compra caducada da acceso]'; end if;
  reset role;
  -- Pedido repetido (webhook duplicado) no crea otra compra
  begin insert into public.compras (user_id, origen, pedido, hasta) values (b, 'pago', 'caducada-1', now() + interval '1 day'); ko := ko + 1; det := det || ' [FALLA S47 pedido duplicado aceptado]'; exception when unique_violation then ok := ok + 1; end;

  -- ===== S48-S56 (migración 010): 1 dispositivo por usuario normal, entra el último =====
  update public.perfiles set activo = true where id = b;
  insert into auth.sessions (id, user_id, created_at, updated_at, aal) values (s1, b, now() - interval '1 hour', now() - interval '1 hour', 'aal1');
  insert into auth.sessions (id, user_id, created_at, updated_at, aal) values (s2, b, now(), now(), 'aal1');
  select count(*) into n from auth.sessions where user_id = b;
  if n = 1 and exists (select 1 from auth.sessions where id = s2) then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S48 usuario con ' || n || ' sesiones]'; end if;
  insert into auth.sessions (id, user_id, created_at, updated_at, aal) values (s3, adm, now(), now(), 'aal2'), (s4, adm, now(), now(), 'aal2');
  select count(*) into n from auth.sessions where user_id = adm;
  if n >= 2 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S49 el admin también tiene límite]'; end if;
  -- B: su sesión vigente sí, la borrada no; no puede usar las funciones de admin
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'session_id', s2)::text, true);
  set local role authenticated;
  if public.mi_sesion_vigente() then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S50 sesión vigente no reconocida]'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'session_id', s1)::text, true);
  if not public.mi_sesion_vigente() then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S51 sesión cerrada sigue vigente]'; end if;
  begin perform public.dispositivos_de(array[adm]); ko := ko + 1; det := det || ' [FALLA S52 usuario ve sesiones ajenas]'; exception when others then ok := ok + 1; end;
  begin perform public.cerrar_dispositivos_de(adm); ko := ko + 1; det := det || ' [FALLA S53 usuario cierra sesiones ajenas]'; exception when others then ok := ok + 1; end;
  begin perform 1 from auth.sessions limit 1; ko := ko + 1; det := det || ' [FALLA S54 usuario lee auth.sessions]'; exception when insufficient_privilege then ok := ok + 1; end;
  reset role;
  -- Admin sin aal2 no puede; con aal2 ve y cierra las de B, pero no las suyas
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
  begin perform public.dispositivos_de(array[b]); ko := ko + 1; det := det || ' [FALLA S55 admin aal1 ve sesiones]'; exception when others then ok := ok + 1; end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  select count(*) into n from public.dispositivos_de(array[b]);
  if n = 1 and public.cerrar_dispositivos_de(b) = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S56 admin no ve o no cierra la sesión de B]'; end if;
  begin perform public.cerrar_dispositivos_de(adm); ko := ko + 1; det := det || ' [FALLA S57 admin cierra su propia sesión desde el panel]'; exception when others then ok := ok + 1; end;
  reset role;

  -- ===== S73-S78 (migración 012): mi_estado(). Las copias anteriores a la 012 no la tienen: se omiten y se dice =====
  if to_regprocedure('public.mi_estado()') is null then
    det := det || ' [OMITIDAS S73-S78: falta la migración 012]';
  else
    insert into auth.sessions (id, user_id, created_at, updated_at, aal) values (s2, b, now(), now(), 'aal1');
    perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'session_id', s2)::text, true);
    set local role authenticated;
    if public.mi_estado() = '{"cuenta":"activa","sesion":true}' then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S73 cuenta activa con sesión]'; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'session_id', s1)::text, true);
    if public.mi_estado() = '{"cuenta":"activa","sesion":false}' then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S74 sesión cerrada no detectada]'; end if;
    -- Con el session_id de otro usuario no vale
    perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated', 'session_id', s2)::text, true);
    if public.mi_estado() ->> 'sesion' = 'false' then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S75 sesión ajena dada por propia]'; end if;
    reset role;
    update public.perfiles set activo = false where id = b;
    perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated', 'session_id', s2)::text, true);
    set local role authenticated;
    if public.mi_estado() ->> 'cuenta' = 'desactivada' then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S76 cuenta desactivada no detectada]'; end if;
    perform set_config('request.jwt.claims', json_build_object('sub', gen_random_uuid(), 'role', 'authenticated')::text, true);
    if public.mi_estado() = '{"cuenta":"eliminada","sesion":false}' then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S77 cuenta eliminada no detectada]'; end if;
    reset role;
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;
    begin perform public.mi_estado(); ko := ko + 1; det := det || ' [FALLA S78 anon usa mi_estado]'; exception when insufficient_privilege then ok := ok + 1; end;
    reset role;
    perform set_config('request.jwt.claims', '', true);
    update public.perfiles set activo = true where id = b;
    delete from auth.sessions where user_id = b;
  end if;

  -- ===== S58-S72 (migración 011): administrador secundario con sus invitados =====
  insert into auth.users (id, email, raw_user_meta_data, aud, role) values
    (sec, 'secundario@test.local', '{"nombre":"Sec"}', 'authenticated', 'authenticated'),
    (inv, 'invitado@test.local', '{"nombre":"Inv"}', 'authenticated', 'authenticated');
  update public.perfiles set rol = 'admin' where id = sec;
  update public.perfiles set invitado_por = sec, revision = 'pendiente' where id = inv;
  insert into auth.sessions (id, user_id, created_at, updated_at, aal) values (s5, inv, now(), now(), 'aal1'), (s6, b, now(), now(), 'aal1');
  perform set_config('request.jwt.claims', json_build_object('sub', sec, 'role', 'authenticated', 'aal', 'aal1')::text, true);
  set local role authenticated;
  select count(*) into n from public.perfiles where id in (a, b, adm, sec, inv);
  if n = 2 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S58 secundario ve ' || n || ' perfiles]'; end if;
  select count(*) into n from public.resultados where user_id = b;
  if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S59 secundario ve resultados ajenos]'; end if;
  begin insert into public.compras (user_id, origen, hasta, creado_por) values (inv, 'admin', now() + interval '6 months', sec); ok := ok + 1;
  exception when others then ko := ko + 1; det := det || ' [FALLA S60 secundario no da acceso a su invitado: ' || sqlerrm || ']'; end;
  begin insert into public.compras (user_id, origen, hasta, creado_por) values (b, 'admin', now() + interval '6 months', sec); ko := ko + 1; det := det || ' [FALLA S61 secundario da acceso a ajeno]';
  exception when others then ok := ok + 1; end;
  begin update public.perfiles set rol = 'admin' where id = inv; ko := ko + 1; det := det || ' [FALLA S62 secundario cambia roles]';
  exception when others then ok := ok + 1; end;
  update public.perfiles set activo = false where id = inv; get diagnostics n = row_count;
  if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S63 secundario no desactiva a su invitado]'; end if;
  update public.perfiles set activo = true where id = inv;
  update public.perfiles set activo = false where id = b; get diagnostics n = row_count;
  if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S64 secundario desactiva a ajeno]'; end if;
  begin perform public.publicar_banco('{"version":"aaaaaaaaaaaa"}'::jsonb); ko := ko + 1; det := det || ' [FALLA S65 secundario publica banco]'; exception when others then ok := ok + 1; end;
  begin perform public.resumen_admins(); ko := ko + 1; det := det || ' [FALLA S66 secundario ve el resumen de admins]'; exception when others then ok := ok + 1; end;
  begin perform public.revisar_alta(inv, 'x'); ko := ko + 1; det := det || ' [FALLA S67 secundario revisa altas]'; exception when others then ok := ok + 1; end;
  begin update public.perfiles set invitado_por = null where id = inv; ko := ko + 1; det := det || ' [FALLA S68 secundario cambia invitado_por]'; exception when others then ok := ok + 1; end;
  begin update public.perfiles set principal = true where id = sec; ko := ko + 1; det := det || ' [FALLA S69 secundario se hace principal]'; exception when others then ok := ok + 1; end;
  select count(*) into n from public.dispositivos_de(array[b, inv]);
  if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S70 secundario ve ' || n || ' sesiones]'; end if;
  begin perform public.estadisticas_admin(); ok := ok + 1; exception when others then ko := ko + 1; det := det || ' [FALLA S71 secundario sin aal2 no usa su resumen]'; end;
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
  set local role authenticated;
  select usuarios into n from public.resumen_admins() where admin_id = sec;
  perform public.revisar_alta(inv, 'conforme');
  if n = 1 and (select revision from public.perfiles where id = inv) = 'revisada' then ok := ok + 1;
  else ko := ko + 1; det := det || ' [FALLA S72 principal no ve o no revisa]'; end if;
  reset role;

  -- ===== S79-S83 (migración 013): conectados por actividad real =====
  if (select provolatile from pg_proc where oid = 'public.mi_estado()'::regprocedure) <> 'v' then
    det := det || ' [OMITIDAS S79-S83: falta la migración 013]';
  else
    -- Sesión renovada hace 50 min y última actividad hace 50 min: desconectado
    update auth.sessions set created_at = now() - interval '50 minutes', updated_at = now() - interval '50 minutes' where id = s5;
    update public.perfiles set ultimo_acceso = now() - interval '50 minutes' where id in (inv, b);
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    set local role authenticated;
    select conectados into n from public.resumen_admins() where admin_id = sec;
    if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S79 inactivo sale conectado]'; end if;
    -- Con una sesión que no es suya no apunta actividad
    perform set_config('request.jwt.claims', json_build_object('sub', inv, 'role', 'authenticated', 'session_id', s6)::text, true);
    perform public.mi_estado();
    select count(*) into n from public.perfiles where id = inv and ultimo_acceso > now() - interval '15 minutes';
    if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S80 apunta actividad sin sesión propia]'; end if;
    -- Con la suya, sí, y sale conectado aunque la sesión no se haya renovado
    perform set_config('request.jwt.claims', json_build_object('sub', inv, 'role', 'authenticated', 'session_id', s5)::text, true);
    perform public.mi_estado();
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    select conectados into n from public.resumen_admins() where admin_id = sec;
    if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S81 activo no sale conectado]'; end if;
    select count(*) into n from public.perfiles where id = b and ultimo_acceso > now() - interval '15 minutes';
    if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S82 toca la actividad de otro]'; end if;
    reset role;
    -- Usuario sin "invitado por": cuenta como directo del principal que mira
    update public.perfiles set invitado_por = null where id = b;
    set local role authenticated;
    select count(*) into n from public.perfiles where rol = 'usuario' and (invitado_por is null or invitado_por = adm);
    if n = (select usuarios from public.resumen_admins() where admin_id = adm) then ok := ok + 1;
    else ko := ko + 1; det := det || ' [FALLA S83 directos mal contados]'; end if;
    reset role;
  end if;

  -- ===== S84-S90 (migración 014): invitaciones pendientes =====
  if not exists (select 1 from pg_attribute where attrelid = 'public.perfiles'::regclass and attname = 'alta_completada') then
    det := det || ' [OMITIDAS S84-S90: falta la migración 014]';
  else
    -- Aceptar la invitación: Auth guarda una contraseña provisional y después confirma. Sigue pendiente.
    update auth.users set email_confirmed_at = null, encrypted_password = '' where id in (inv, b);
    update public.perfiles set alta_completada = null where id in (inv, b);
    update public.perfiles set invitado_por = adm where id = b;
    update auth.users set encrypted_password = 'provisional' where id = inv;
    update auth.users set email_confirmed_at = now() where id = inv;
    select count(*) into n from public.perfiles where id = inv and alta_completada is null;
    if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S84 la contraseña provisional completa el alta]'; end if;
    -- Un cambio de otra cosa tampoco la completa
    update auth.users set raw_user_meta_data = '{"nombre":"Z"}' where id = inv;
    select count(*) into n from public.perfiles where id = inv and alta_completada is null;
    if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S85 otro cambio completa el alta]'; end if;
    -- El invitado no puede marcársela
    perform set_config('request.jwt.claims', json_build_object('sub', inv, 'role', 'authenticated')::text, true);
    set local role authenticated;
    begin update public.perfiles set alta_completada = now() where id = inv; ko := ko + 1; det := det || ' [FALLA S86 el invitado completa su alta a mano]'; exception when insufficient_privilege then ok := ok + 1; end;
    -- El secundario ve la suya, no la ajena, y no la cambia
    perform set_config('request.jwt.claims', json_build_object('sub', sec, 'role', 'authenticated')::text, true);
    select count(*) into n from public.perfiles where id in (inv, b) and alta_completada is null;
    if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S87 secundario ve ' || n || ' pendientes]'; end if;
    begin update public.perfiles set alta_completada = now() where id = inv; ko := ko + 1; det := det || ' [FALLA S88 secundario completa el alta]'; exception when insufficient_privilege then ok := ok + 1; end;
    reset role;
    -- La persona crea su contraseña: completada, y solo la suya
    update auth.users set encrypted_password = 'propia' where id = inv;
    if (select alta_completada from public.perfiles where id = inv) is not null
       and (select alta_completada from public.perfiles where id = b) is null then ok := ok + 1;
    else ko := ko + 1; det := det || ' [FALLA S89 crear la contraseña no completa el alta]'; end if;
    if not has_function_privilege('authenticated', 'privado.marcar_alta_completada()', 'execute')
       and not has_function_privilege('anon', 'privado.marcar_alta_completada()', 'execute') then ok := ok + 1;
    else ko := ko + 1; det := det || ' [FALLA S90 función del disparador ejecutable]'; end if;
  end if;

  -- ===== S91-S97 (migración 015): incidencias =====
  if to_regclass('public.incidencias') is null then
    det := det || ' [OMITIDAS S91-S97: falta la migración 015]';
  else
    declare r1 jsonb; r2 jsonb; r3 jsonb; r4 jsonb; begin
      r1 := public.registrar_incidencia('prueba', 'servidor', 'fallo 500', null, null, 'inicio', 1, 'x', b);
      r2 := public.registrar_incidencia('prueba', 'servidor', 'fallo 502', null, null, 'inicio', 1, 'x', b);
      if r1->>'ticket' ~ ('^' || to_char(now() at time zone 'Europe/Madrid', 'YYYYMMDD') || '\d{4}(-\d+)?$')
         and r1->>'ticket' = r2->>'ticket' and (r1->>'avisar')::boolean and not (r2->>'avisar')::boolean then ok := ok + 1;
      else ko := ko + 1; det := det || ' [FALLA S91 tique, agrupado o aviso de grave]'; end if;
      r1 := public.registrar_incidencia('prueba', 'enlace', 'caducado', null, null, 'login', 1, 'x', null);
      r2 := public.registrar_incidencia('prueba', 'enlace', 'caducado', null, null, 'login', 1, 'x', null);
      r3 := public.registrar_incidencia('prueba', 'enlace', 'caducado', null, null, 'login', 1, 'x', null);
      r4 := public.registrar_incidencia('prueba', 'ayuda', 'hola', null, null, 'login', 1, 'x', null);
      if not (r1->>'avisar')::boolean and not (r2->>'avisar')::boolean and (r3->>'avisar')::boolean
         and (r4->>'avisar')::boolean and r4->>'ticket' <> r3->>'ticket' then ok := ok + 1;
      else ko := ko + 1; det := det || ' [FALLA S92 leve a la tercera o tique repetido]'; end if;
      for n in 1..14 loop perform public.registrar_incidencia('prueba', 'red', 'x', null, null, null, 1, 'x', null); end loop;
      if not (public.registrar_incidencia('prueba', 'red', 'x', null, null, null, 1, 'x', null)->>'aceptada')::boolean then ok := ok + 1;
      else ko := ko + 1; det := det || ' [FALLA S93 sin límite por conexión]'; end if;
    end;
    perform set_config('request.jwt.claims', '{"role":"anon"}', true);
    set local role anon;
    begin perform 1 from public.incidencias limit 1; ko := ko + 1; det := det || ' [FALLA S94 anon lee incidencias]'; exception when insufficient_privilege then ok := ok + 1; end;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
    set local role authenticated;
    select count(*) into n from public.incidencias;
    if n = 0 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S95 un usuario lee incidencias]'; end if;
    begin perform public.registrar_incidencia('x', 'red', 'x', null, null, null, 1, 'x', null); ko := ko + 1; det := det || ' [FALLA S96 usuario llama a registrar_incidencia]'; exception when insufficient_privilege then ok := ok + 1; end;
    reset role;
    perform set_config('request.jwt.claims', json_build_object('sub', adm, 'role', 'authenticated', 'aal', 'aal2')::text, true);
    set local role authenticated;
    update public.incidencias set estado = 'resuelta' where user_id = b; get diagnostics n = row_count;
    begin update public.incidencias set mensaje = 'y'; n := -1; exception when insufficient_privilege then null; end;
    if n = 1 then ok := ok + 1; else ko := ko + 1; det := det || ' [FALLA S97 el principal no resuelve o cambia de más: ' || n || ']'; end if;
    reset role;
  end if;

  -- ===== Permisos por defecto (parche H5): una tabla nueva no debe quedar abierta =====
  create table public._prueba_permisos_por_defecto (x int);
  if has_table_privilege('anon', 'public._prueba_permisos_por_defecto', 'select') then
    ko := ko + 1; det := det || ' [FALLA S30 tabla nueva accesible a anon (H5)]';
  else ok := ok + 1; end if;

  raise exception 'RESUMEN: % PASA, % FALLA.%', ok, ko, coalesce(nullif(det, ''), ' Todo correcto.');
end $$;
