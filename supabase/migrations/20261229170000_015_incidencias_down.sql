-- Reversión de 015. Antes: volver a la app anterior y borrar la función "incidencias".
drop function if exists public.registrar_incidencia(text, text, text, text, text, text, int, text, uuid);
drop table if exists privado.incidencias_limite;
drop table if exists public.incidencias;
