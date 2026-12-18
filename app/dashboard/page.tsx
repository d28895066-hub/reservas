import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { localToInstant } from "@/lib/slots";
import { addDays, isDate, mondayOf, todayIn } from "@/lib/dates";
import { setStatus } from "./actions";

type SP = Promise<Record<string, string | string[] | undefined>>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const STATUS: Record<string, { label: string; cls: string }> = {
  booked: { label: "Reservada", cls: "bg-emerald-50 text-emerald-700" },
  cancelled: { label: "Cancelada", cls: "bg-zinc-100 text-zinc-600" },
  no_show: { label: "No se presentó", cls: "bg-amber-50 text-amber-800" },
};

const btn = "rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";

type Appt = {
  id: string; customer_name: string; customer_phone: string; starts_at: string; status: string;
  services: { name: string } | null; staff: { name: string } | null;
};

async function Content({ searchParams }: { searchParams: SP }) {
  await connection(); // Date.now() de la sesión de Supabase: render solo en petición
  const sp = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: biz } = await supabase.from("businesses").select("id, timezone").eq("owner_id", user.id).maybeSingle();
  if (!biz) return <p className="text-zinc-600">No encontramos tu negocio.</p>;
  const tz = biz.timezone;

  const view = one(sp.view) === "week" ? "week" : "day";
  const rawDate = one(sp.date);
  const date = isDate(rawDate) ? rawDate : todayIn(tz);
  const first = view === "week" ? mondayOf(date) : date;
  const step = view === "week" ? 7 : 1;
  const last = addDays(first, step - 1);

  const { data } = await supabase
    .from("appointments")
    .select("id, customer_name, customer_phone, starts_at, status, services(name), staff(name)")
    .eq("business_id", biz.id)
    .gte("starts_at", localToInstant(first, "00:00", tz).toISOString())
    .lt("starts_at", localToInstant(addDays(last, 1), "00:00", tz).toISOString())
    .order("starts_at");
  const appts = (data ?? []) as unknown as Appt[];

  const dayKey = (iso: string) => new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date(iso));
  const time = (iso: string) => new Intl.DateTimeFormat("es-MX", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(iso));
  const long = (d: string) => new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long" }).format(new Date(d + "T12:00:00Z"));
  const href = (v: string, d: string) => `/dashboard?view=${v}&date=${d}`;
  const today = todayIn(tz);

  const days = Array.from({ length: step }, (_, i) => addDays(first, i));
  const title = view === "day" ? long(date) : `Semana del ${long(first)} al ${long(last)}`;

  const card = (a: Appt) => (
    <li key={a.id} className="rounded-xl border border-zinc-200 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-display text-lg font-semibold tabular-nums">{time(a.starts_at)}</p>
        <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS[a.status]?.cls ?? ""}`}>{STATUS[a.status]?.label ?? a.status}</span>
      </div>
      <p className="mt-1 font-medium">{a.customer_name}</p>
      <p className="text-sm text-zinc-600">{a.customer_phone}</p>
      <p className="mt-1 text-sm text-zinc-700">{a.services?.name} · con {a.staff?.name}</p>
      {a.status === "booked" && (
        <form action={setStatus} className="mt-3 flex gap-2">
          <input type="hidden" name="id" value={a.id} />
          <button name="status" value="no_show" className={btn}>No se presentó</button>
          <button name="status" value="cancelled" className={btn}>Cancelar</button>
        </form>
      )}
    </li>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-semibold first-letter:uppercase">{title}</h1>
        <div role="group" aria-label="Vista" className="flex overflow-hidden rounded-lg border border-zinc-300 text-sm">
          {(["day", "week"] as const).map((v) => (
            <Link key={v} href={href(v, date)} aria-current={v === view ? "true" : undefined}
              className={`px-3 py-2 ${v === view ? "bg-emerald-600 text-white" : "hover:bg-zinc-50"}`}>
              {v === "day" ? "Día" : "Semana"}
            </Link>
          ))}
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Link href={href(view, addDays(date, -step))} className={btn}>Anterior</Link>
        <Link href={href(view, today)} className={btn}>Hoy</Link>
        <Link href={href(view, addDays(date, step))} className={btn}>Siguiente</Link>
      </div>

      {view === "day" ? (
        appts.length ? <ul className="mt-6 space-y-3">{appts.map(card)}</ul> : <p className="mt-6 text-zinc-600">No hay citas en este día</p>
      ) : (
        <div className="mt-6 space-y-6">
          {days.map((d) => {
            const list = appts.filter((a) => dayKey(a.starts_at) === d);
            return (
              <section key={d} aria-labelledby={`d-${d}`}>
                <h2 id={`d-${d}`} className="font-display text-base font-semibold first-letter:uppercase">
                  {long(d)}{d === today && <span className="ml-2 text-sm font-normal text-emerald-700">hoy</span>}
                </h2>
                {list.length ? <ul className="mt-2 space-y-3">{list.map(card)}</ul> : <p className="mt-2 text-sm text-zinc-600">No hay citas en este día</p>}
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}

export default function DashboardPage(props: { searchParams: SP }) {
  return (
    <Suspense fallback={<p className="text-zinc-600">Cargando…</p>}>
      <Content {...props} />
    </Suspense>
  );
}
