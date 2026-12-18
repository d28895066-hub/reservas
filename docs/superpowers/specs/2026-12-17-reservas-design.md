# Reservas — diseño (v1)

## Para qué
Proyecto de portafolio: un SaaS de citas en línea para negocios locales (barberías, salones, consultorios).
Genérico, con una cuenta demo ya llena de datos para que cualquiera lo pruebe en un clic.
Éxito = demo en vivo que funciona de punta a punta y muestra login, multi-negocio, calendario y reglas de reserva sólidas.

## Objetivos
**Cliente final** (sin cuenta): entra a `/b/<slug-del-negocio>`, elige servicio → empleado → día → hueco libre, escribe nombre, teléfono y email, y confirma. Ve una página de confirmación con un enlace para cancelar (`/cancel/<token>`).

**Dueño del negocio** (con cuenta):
- Se registra con email y contraseña; al registrarse crea su negocio (nombre + slug).
- Configura servicios (nombre, duración en minutos, precio), empleados y su horario semanal (varios tramos por día, así caben los descansos) y días libres.
- Ve las citas de un día y de una semana, crea citas a mano y marca una cita como "no se presentó" o "cancelada".

**Cuenta demo**: el botón "Probar demo" en la portada entra como `demo@reservas.test`, en la "Barbería Demo", con servicios, 3 empleados y citas de esta semana.

## Reglas
- Nunca dos citas que se solapen para el mismo empleado, ni con reservas simultáneas: lo garantiza la base de datos con una restricción de exclusión sobre (empleado, rango de tiempo), no solo el código.
- No se puede reservar en el pasado ni fuera del horario del empleado ni en sus días libres.
- Cada negocio solo lee y escribe sus datos (Row Level Security de Postgres).
- El público nunca puede leer citas ajenas: solo ve qué huecos están libres. La reserva pasa por una función de la base de datos que valida todo.
- Las horas se guardan en UTC y se muestran en la zona horaria del negocio (campo `timezone`, por defecto `America/Mexico_City`).

## Fuera de la v1
Pagos en línea, WhatsApp, app móvil, recordatorio 24 h antes y emails de confirmación. Los emails y el recordatorio requieren un proveedor de correo y una tarea programada; quedan para la v2. En la v1 la confirmación se muestra en pantalla.

## Enfoques considerados
1. **Next.js + Supabase (Postgres + Auth)** — elegido. Es la combinación más pedida en ofertas, se despliega gratis en Vercel, y Postgres permite garantizar la regla de no solapar en la propia base de datos.
2. Next.js + SQLite/Prisma — más simple en local, pero no persiste en Vercel y la regla de no solapar quedaría solo en el código.
3. Herramienta no-code (Bubble, etc.) — rápida, pero no demuestra habilidades de programación en un portafolio.

## Decisiones de cómo se hace (mías)
- Next.js (App Router, TypeScript, Tailwind), `@supabase/ssr` para la sesión.
- Proyecto nuevo de Supabase en el plan gratuito, separado de los existentes.
- Cálculo de huecos libres en el servidor: horario del empleado − citas ocupadas, en pasos de 15 minutos.
- Interfaz en español.

## Queda para quien construye
Diseño visual, estructura de carpetas, nombres de tablas y columnas.
