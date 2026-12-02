# Estado de Test CAP

Actualizado: 2-12-2026. Claude lo actualiza al terminar cada tarea.

## Hecho (en `main`)
- Cuentas, verificación en dos pasos para principales, captcha Turnstile, correos en español con Gmail.
- Banco privado en Supabase; versión de prueba de 231 preguntas; acceso dado por el admin (spec 006, sin cobro).
- 1 dispositivo por usuario normal, entra el último (spec 007).
- Principales (2) y administradores secundarios con sus invitados; altas solo por invitación; bandeja
  "Altas nuevas" y vista "Administradores" (spec 008).
- Capacitor 8.6.3, APK y AAB firmados; copia de seguridad semanal cifrada; aviso diario para que Supabase no se pause.
- Aviso legal del Ministerio cumplido (cita de la fuente y fecha); política de privacidad y condiciones de compra.

## Pendiente (en orden)
1. Probar la spec 008 de principio a fin: invitar A → hacer admin → A invita a B con nota → B en prueba →
   aparece en "Altas nuevas" → A da acceso a B. Confirma también que invitar funciona con el registro cerrado.
2. "Eliminar mi cuenta" con contraseña errónea (con la cuenta B).
3. Abrir una copia de seguridad con la frase (ordenador o Termux).
4. Febrero 2027 (alta fiscal): elegir Paddle o Stripe; webhook que active 6 meses y guarde la renuncia al
   desistimiento; proveedor en la política de privacidad; revisión del gestor.
5. Play Store (en pausa): 12 probadores 14 días; cuenta de revisor; si es de pago dentro de Play, Google Play Billing.
6. Limpiar documentación antigua que describe la publicación del banco por GitHub.

## Recordatorios
- GitHub desactiva las tareas programadas tras 60 días sin commits (avisa por correo; se reactivan con un botón).
- APK anteriores al 27-11-2026 conservan el banco completo; para cortarlos, desactivar la cuenta.
