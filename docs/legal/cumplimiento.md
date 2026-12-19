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
| 6 | Faltaban NIF y domicilio del titular | LSSI art. 10 | Corregido 19-12: `aviso-legal.html` (falta rellenar NIF y domicilio) |
| 7 | Al eliminar la cuenta se borran sus compras en cascada | Código de Comercio art. 30 | Pendiente, antes de activar el cobro: anonimizar en vez de borrar |

No aplican: Reglamento europeo de IA e ISO/IEC 42001 (no hay IA), banner de cookies (solo almacenamiento técnico),
Ley 11/2023 de accesibilidad (exención de microempresas).
