# Reservas

Citas en línea para negocios locales (barberías, salones, consultorios). Cada negocio comparte un enlace, sus clientes reservan solos a cualquier hora y el dueño gestiona todo desde un panel.

**Demo en vivo:** https://reservas-gamma-red.vercel.app (botón "Probar demo", sin registrarte)

## Qué problema resuelve

Un negocio pequeño agenda por llamadas y mensajes: se pierden citas, se cruzan horarios y alguien tiene que contestar todo el día. Reservas le da al cliente un enlace donde elige servicio, empleado, día y hora libre, y le da al dueño un calendario donde ver y administrar las citas. Nunca hay dos citas encimadas para el mismo empleado.

## Funciones

**Cliente (sin cuenta)**
- Página pública por negocio: `/b/<slug>`. Flujo servicio, empleado, día y hueco libre.
- Confirmación en pantalla con un enlace para cancelar la cita.

**Dueño (con cuenta)**
- Registro con email y contraseña; al registrarse se crea su negocio.
- Citas por día y por semana (hora local del negocio), con acciones "No se presentó" y "Cancelar".
- Alta manual de citas (por ejemplo, las que llegan por teléfono).
- Configuración de servicios (duración y precio), empleados, horario semanal con varios tramos por día (para descansos) y días libres.

## Probar la demo

- En la portada, el botón **Probar demo** entra directo a la "Barbería Demo", con servicios, 3 empleados y citas de la semana.
- La página pública de esa barbería está en [`/b/barberia-demo`](/b/barberia-demo).

## Stack

Next.js 16 (App Router, Cache Components, Server Actions), TypeScript, Tailwind CSS 4, Supabase (Postgres + Auth), `@supabase/ssr`, date-fns, Vitest.

## Lo técnico interesante

- **Sin citas solapadas, garantizado por la base de datos.** La tabla `appointments` tiene una restricción de exclusión (`no_overlap`, con la extensión `btree_gist`) sobre el empleado y el rango de tiempo de la cita. Aunque dos personas reserven el mismo hueco en el mismo milisegundo, Postgres rechaza una de las dos; no depende de que el código "revise antes".
- **Aislamiento por negocio con Row Level Security.** Cada dueño solo lee y escribe filas de su negocio; las políticas se apoyan en funciones auxiliares (`owns_business`, `owns_staff`).
- **El público nunca lee citas ajenas.** El cliente anónimo no tiene acceso a `appointments`. Para reservar, consultar huecos ocupados o cancelar usa funciones `security definer` (`book_appointment`, `get_busy`, `cancel_appointment`...) que validan todo (pasado, horario del empleado, días libres) y solo devuelven lo mínimo necesario.
- **Huecos calculados en la zona horaria del negocio.** Las horas se guardan en UTC y los huecos se calculan con la hora local del negocio (`lib/slots.ts`), incluyendo tramos con descanso, días libres y citas ocupadas. Tiene tests con Vitest, igual que el parser de tramos de horario (`lib/hours.ts`).
- Pruebas SQL de las reglas de reserva en `supabase/tests/rules.sql`.

## Correrlo en local

1. Crea un proyecto en Supabase y aplica en orden las migraciones de `supabase/migrations/`.
2. Copia `.env.example` a `.env.local` y completa la URL y la clave publicable del proyecto, y `DEMO_EMAIL` / `DEMO_PASSWORD` para el botón de la demo.
3. Para recrear la demo, ejecuta `supabase/seed.sql` en el editor SQL (usa la misma contraseña que pusiste en `DEMO_PASSWORD`; se puede volver a ejecutar para reiniciarla).
4. Instala y arranca:

```bash
npm install
npm run dev     # http://localhost:3000
npm test        # tests de Vitest
```

Las reglas de reserva se prueban contra la base de datos real (todo se deshace al final). Necesitas `psql` y la cadena de conexión del proyecto (Supabase → Connect) en `DATABASE_URL`:

```bash
DATABASE_URL="postgresql://..." npm run test:db
```

## Limitaciones de la v1

- Sin recordatorios por email (requieren un proveedor de correo y una tarea programada). El registro sí envía el email de confirmación de Supabase, que en el plan gratis tiene un límite bajo de envíos por hora.
- Sin pagos en línea.
- Sin integración con WhatsApp.
- Sin app móvil; la web está pensada para usarse bien desde el celular.
