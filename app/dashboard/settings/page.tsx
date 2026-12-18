import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { formatRanges } from "@/lib/hours";
import { todayIn } from "@/lib/dates";
import { removeTimeOff } from "../actions";
import { HoursForm, ServiceForm, StaffForm, TimeOffForm } from "./Forms";

const DAYS: [number, string][] = [[1, "Lunes"], [2, "Martes"], [3, "Miércoles"], [4, "Jueves"], [5, "Viernes"], [6, "Sábado"], [0, "Domingo"]];
const h2 = "font-display text-xl font-semibold";

async function Content() {
  await connection(); // Date.now() de la sesión de Supabase: render solo en petición
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: biz } = await supabase.from("businesses").select("id, timezone").eq("owner_id", user.id).maybeSingle();
  if (!biz) return <p className="text-zinc-600">No encontramos tu negocio.</p>;

  const [{ data: services }, { data: staff }] = await Promise.all([
    supabase.from("services").select("id, name, duration_min, price, active").eq("business_id", biz.id).order("name"),
    supabase.from("staff").select("id, name, active").eq("business_id", biz.id).order("name"),
  ]);
  const ids = (staff ?? []).map((s) => s.id);
  const [{ data: hours }, { data: off }] = ids.length
    ? await Promise.all([
        supabase.from("working_hours").select("staff_id, weekday, start_time, end_time").in("staff_id", ids).order("start_time"),
        supabase.from("time_off").select("id, staff_id, day").in("staff_id", ids).gte("day", todayIn(biz.timezone)).order("day"),
      ])
    : [{ data: [] }, { data: [] }];
  const nameOf = (id: string) => staff?.find((s) => s.id === id)?.name ?? "";
  const fmtDay = (d: string) => new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", dateStyle: "full" }).format(new Date(d + "T12:00:00Z"));

  return (
    <div className="space-y-12">
      <h1 className="font-display text-2xl font-semibold">Configuración</h1>

      <section aria-labelledby="s-serv" className="space-y-3">
        <h2 id="s-serv" className={h2}>Servicios</h2>
        {(services ?? []).map((s) => <ServiceForm key={s.id} service={s} />)}
        <h3 className="pt-2 text-sm font-semibold text-zinc-700">Nuevo servicio</h3>
        <ServiceForm />
      </section>

      <section aria-labelledby="s-staff" className="space-y-3">
        <h2 id="s-staff" className={h2}>Empleados</h2>
        {(staff ?? []).map((s) => <StaffForm key={s.id} staff={s} />)}
        <h3 className="pt-2 text-sm font-semibold text-zinc-700">Nuevo empleado</h3>
        <StaffForm />
      </section>

      <section aria-labelledby="s-hours" className="space-y-6">
        <h2 id="s-hours" className={h2}>Horario por empleado</h2>
        <p className="text-sm text-zinc-600">Escribe los tramos separados por coma, por ejemplo 10:00-14:00, 15:00-19:00. Déjalo vacío si ese día no trabaja.</p>
        {(staff ?? []).map((s) => (
          <fieldset key={s.id} className="space-y-3 rounded-xl border border-zinc-200 p-4">
            <legend className="px-1 font-medium">{s.name}</legend>
            {DAYS.map(([wd, label]) => (
              <HoursForm key={`${s.id}-${wd}`} staffId={s.id} weekday={wd} label={label}
                value={formatRanges((hours ?? []).filter((h) => h.staff_id === s.id && h.weekday === wd))} />
            ))}
          </fieldset>
        ))}
      </section>

      <section aria-labelledby="s-off" className="space-y-3">
        <h2 id="s-off" className={h2}>Días libres</h2>
        {staff?.length ? <TimeOffForm staff={staff} /> : null}
        {off?.length ? (
          <ul className="divide-y divide-zinc-200 rounded-xl border border-zinc-200">
            {off.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                <span><span className="font-medium">{nameOf(o.staff_id)}</span> · {fmtDay(o.day)}</span>
                <form action={removeTimeOff}>
                  <input type="hidden" name="id" value={o.id} />
                  <button className="rounded-lg border border-zinc-300 px-3 py-2 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600">Quitar</button>
                </form>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-zinc-600">No hay días libres próximos.</p>}
      </section>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<p className="text-zinc-600">Cargando…</p>}>
      <Content />
    </Suspense>
  );
}
