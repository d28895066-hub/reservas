import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSlots } from "@/lib/availability";
import { addDays, isDate, todayIn } from "@/lib/dates";
import ManualForm from "./ManualForm";

type SP = Promise<Record<string, string | string[] | undefined>>;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const card = "block rounded-xl border border-zinc-200 px-4 py-4 hover:border-emerald-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";
const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";

async function Content({ searchParams }: { searchParams: SP }) {
  await connection(); // Date.now() de la sesión de Supabase: render solo en petición
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: biz } = await supabase.from("businesses").select("id, slug, timezone").eq("owner_id", user.id).maybeSingle();
  if (!biz) return <p className="text-zinc-600">No encontramos tu negocio.</p>;
  const tz = biz.timezone;
  const base = "/dashboard/new";

  const sid = one(sp.service);
  const tid = one(sp.staff);
  const { data: service } = sid && UUID.test(sid)
    ? await supabase.from("services").select("id, name, duration_min").eq("id", sid).eq("business_id", biz.id).eq("active", true).maybeSingle()
    : { data: null };
  const { data: staff } = service && tid && UUID.test(tid)
    ? await supabase.from("staff").select("id, name").eq("id", tid).eq("business_id", biz.id).eq("active", true).maybeSingle()
    : { data: null };

  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-MX", { timeZone: tz, ...o }).format(d);
  const today = todayIn(tz);
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  const rawDate = one(sp.date);
  const date = isDate(rawDate) ? rawDate : today;
  const rawSlot = one(sp.slot);
  const slotDate = rawSlot && !isNaN(Date.parse(rawSlot)) ? new Date(rawSlot) : null;

  let step: React.ReactNode;
  if (!service) {
    const { data: list } = await supabase.from("services").select("id, name, duration_min").eq("business_id", biz.id).eq("active", true).order("name");
    step = (
      <>
        <h2 className="text-lg font-semibold">Elige un servicio</h2>
        {list?.length ? (
          <ul className="mt-4 space-y-3">
            {list.map((s) => (
              <li key={s.id}><Link href={`${base}?service=${s.id}`} className={card}><span className="block font-medium">{s.name}</span><span className="block text-sm text-zinc-600">{s.duration_min} min</span></Link></li>
            ))}
          </ul>
        ) : <p className="mt-4 text-zinc-600">Primero crea un servicio en <Link href="/dashboard/settings" className="text-emerald-700 underline">Configuración</Link>.</p>}
      </>
    );
  } else if (!staff) {
    const { data: list } = await supabase.from("staff").select("id, name").eq("business_id", biz.id).eq("active", true).order("name");
    step = (
      <>
        <h2 className="text-lg font-semibold">¿Con quién?</h2>
        <ul className="mt-4 space-y-3">
          {(list ?? []).map((t) => (
            <li key={t.id}><Link href={`${base}?service=${service.id}&staff=${t.id}`} className={card}><span className="font-medium">{t.name}</span></Link></li>
          ))}
        </ul>
      </>
    );
  } else if (slotDate) {
    step = (
      <>
        <h2 className="text-lg font-semibold">Datos del cliente</h2>
        <dl className="mt-4 max-w-lg space-y-1 rounded-xl bg-zinc-50 p-4 text-sm">
          <div><dt className="inline text-zinc-600">Servicio: </dt><dd className="inline font-medium">{service.name}</dd></div>
          <div><dt className="inline text-zinc-600">Con: </dt><dd className="inline font-medium">{staff.name}</dd></div>
          <div><dt className="inline text-zinc-600">Cuándo: </dt><dd className="inline font-medium">{fmt(slotDate, { dateStyle: "full", timeStyle: "short" })}</dd></div>
        </dl>
        <ManualForm service={service.id} staff={staff.id} slot={slotDate.toISOString()} />
      </>
    );
  } else {
    const slots = await getSlots(biz.slug, service.id, staff.id, date);
    const q = `${base}?service=${service.id}&staff=${staff.id}`;
    step = (
      <>
        <h2 className="text-lg font-semibold">Elige día y hora</h2>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {days.map((d) => (
            <Link key={d} href={`${q}&date=${d}`} aria-current={d === date ? "date" : undefined}
              className={`shrink-0 rounded-lg border px-3 py-2 text-sm ${focus} ${d === date ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 hover:border-emerald-600"}`}>
              {new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(new Date(d + "T12:00:00Z")).replace(" de ", " ")}
            </Link>
          ))}
        </div>
        {slots.length === 0 ? (
          <p className="mt-6 text-zinc-600">No hay horarios libres este día</p>
        ) : (
          <ul className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-5">
            {slots.map((s) => (
              <li key={s.toISOString()}>
                <Link href={`${q}&date=${date}&slot=${encodeURIComponent(s.toISOString())}`}
                  className={`block rounded-lg border border-zinc-300 py-3 text-center hover:border-emerald-600 hover:text-emerald-700 ${focus}`}>
                  {fmt(s, { hour: "2-digit", minute: "2-digit", hour12: false })}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  return (
    <>
      <h1 className="font-display text-2xl font-semibold">Nueva cita</h1>
      {service && (
        <p className="mt-1 text-sm text-zinc-600">
          <Link href={base} className="text-emerald-700 underline underline-offset-2">Empezar de nuevo</Link>
        </p>
      )}
      <div className="mt-6">{step}</div>
    </>
  );
}

export default function NewAppointmentPage(props: { searchParams: SP }) {
  return (
    <Suspense fallback={<p className="text-zinc-600">Cargando…</p>}>
      <Content {...props} />
    </Suspense>
  );
}
