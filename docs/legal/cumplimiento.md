# Cumplimiento legal – Test CAP

Revisión de RGPD, LSSI y consumo. No sustituye a un abogado.

**Última revisión:** 19-12-2026

| # | Hallazgo | Norma | Estado |
|---|---|---|---|
| 1 | Google Fonts se cargaban desde Google: cada visita enviaba la IP a Google sin informar | RGPD arts. 6 y 13 | Corregido 19-12: fuentes en `vendor/fonts/` y CSP solo `'self'` |
| 2 | Los admins secundarios ven datos de usuarios y la política no lo decía | RGPD arts. 13, 29 y 32.4 | Corregido 19-12: apartado «Quién ve tus datos dentro de la app» + `compromiso-confidencialidad-admin.md` |
| 3 | Correos enviados con Gmail: posible falta de contrato de encargado | RGPD art. 28 | Pendiente: comprobar el SMTP de Supabase |
| 4 | Transferencias fuera de la UE descritas de forma vaga | RGPD art. 13.1.f | Pendiente |
| 5 | Sin registro de actividades de tratamiento | RGPD art. 30 | Pendiente |
| 6 | Aviso legal del titular | LSSI art. 10 | Corregido 19-12: `aviso-legal.html` con nombre y email. Sin cobro ni publicidad no hay actividad económica, así que NIF y domicilio aún no son obligatorios [Probable]. Antes del primer cobro: ver checklist abajo |
| 7 | Al eliminar la cuenta se borran sus compras en cascada | Código de Comercio art. 30 | Pendiente, antes de activar el cobro: anonimizar en vez de borrar |

No aplican: Reglamento europeo de IA e ISO/IEC 42001 (no hay IA), banner de cookies (solo almacenamiento técnico),
Ley 11/2023 de accesibilidad (exención de microempresas).

## Checklist obligatorio antes del primer cobro (o de poner publicidad)

- [ ] Alta fiscal hecha (autónomo o SL).
- [ ] `aviso-legal.html`: añadir NIF y domicilio. Para no publicar tu casa: domicilio de la actividad en una oficina
      virtual o coworking (autónomo) o domicilio social de la SL. Un apartado de correos no vale.
- [ ] Añadir `<meta name="robots" content="noindex">` a `aviso-legal.html` (sigue accesible, pero Google no lo indexa).
- [ ] Quitar de `aviso-legal.html` el aviso «Ahora mismo Test CAP es gratuita».
- [ ] Punto 7: anonimizar las compras al eliminar una cuenta en vez de borrarlas.
- [ ] Revisar `condiciones.html` y `privacidad.html` con el proveedor de pago elegido.
