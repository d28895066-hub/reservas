import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publicClient } from "@/lib/supabase/public";
import { getSlots } from "@/lib/availability";
import { isDate } from "@/lib/dates";
import BookingForm from "./BookingForm";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

const card = "block rounded-xl border border-zinc-200 px-4 py-4 hover:border-emerald-600 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";

async function Content({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const sp = await searchParams;
  const db = publicClient();
  const { data: biz } = await db.from("businesses").select("id, name, timezone").eq("slug", slug).maybeSingle();
  if (!biz) notFound();
  const tz = biz.timezone;
  const base = `/b/${slug}`;

  const sid = one(sp.service);
  const tid = one(sp.staff);
  const { data: service } = sid && UUID.test(sid)
    ? await db.from("services").select("id, name, duration_min, price").eq("id", sid).eq("business_id", biz.id).eq("active", true).maybeSingle()
    : { data: null };
  const { data: staff } = service && tid && UUID.test(tid)
    ? await db.from("staff").select("id, name").eq("id", tid).eq("business_id", biz.id).eq("active", true).maybeSingle()
    : { data: null };

  const money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
  const fmt = (d: Date, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("es-MX", { timeZone: tz, ...o }).format(d);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: tz }).format(new Date());
  const days = Array.from({ length: 14 }, (_, i) => new Date(new Date(today + "T12:00:00Z").getTime() + i * 86_400_000));
  const iso = (d: Date) => d.toISOString().slice(0, 10);

  const rawDate = one(sp.date);
  const date = isDate(rawDate) ? rawDate : today;
  const rawSlot = one(sp.slot);
  const slotDate = rawSlot && !isNaN(Date.parse(rawSlot)) ? new Date(rawSlot) : null;

  let step: React.ReactNode;
  if (!service) {
    const { data: services } = await db.from("services").select("id, name, duration_min, price").eq("business_id", biz.id).eq("active", true).order("name");
    step = (
      <>
        <h2 className="text-lg font-semibold">Elige un servicio</h2>
        <ul className="mt-4 space-y-3">
          {(services ?? []).map((s) => (
            <li key={s.id}>
              <Link href={`${base}?service=${s.id}`} className={card}>
                <span className="block font-medium">{s.name}</span>
                <span className="block text-sm text-zinc-600">{s.duration_min} min · {money.format(Number(s.price))}</span>
              </Link>
            </li>
          ))}
        </ul>
      </>
    );
  } else if (!staff) {
    const { data: list } = await db.from("staff").select("id, name").eq("business_id", biz.id).eq("active", true).order("name");
    step = (
      <>
        <h2 className="text-lg font-semibold">¿Con quién?</h2>
        <ul className="mt-4 space-y-3">
          {(list ?? []).map((t) => (
            <li key={t.id}>
              <Link href={`${base}?service=${service.id}&staff=${t.id}`} className={card}>
                <span className="font-medium">{t.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      </>
    );
  } else if (slotDate) {
    step = (
      <>
        <h2 className="text-lg font-semibold">Confirma tu cita</h2>
        <dl className="mt-4 space-y-1 rounded-xl bg-zinc-50 p-4 text-sm">
          <div><dt className="inline text-zinc-600">Servicio: </dt><dd className="inline font-medium">{service.name}</dd></div>
          <div><dt className="inline text-zinc-600">Con: </dt><dd className="inline font-medium">{staff.name}</dd></div>
          <div><dt className="inline text-zinc-600">Cuándo: </dt><dd className="inline font-medium">{fmt(slotDate, { dateStyle: "full", timeStyle: "short" })}</dd></div>
        </dl>
        <BookingForm slug={slug} service={service.id} staff={staff.id} slot={slotDate.toISOString()} />
      </>
    );
  } else {
    const slots = await getSlots(slug, service.id, staff.id, date);
    const q = `${base}?service=${service.id}&staff=${staff.id}`;
    step = (
      <>
        <h2 className="text-lg font-semibold">Elige día y hora</h2>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
          {days.map((d) => (
            <Link
              key={iso(d)}
              href={`${q}&date=${iso(d)}`}
              aria-current={iso(d) === date ? "date" : undefined}
              className={`shrink-0 rounded-lg border px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 ${iso(d) === date ? "border-emerald-600 bg-emerald-600 text-white" : "border-zinc-300 hover:border-emerald-600"}`}
            >
              {new Intl.DateTimeFormat("es-MX", { timeZone: "UTC", weekday: "short", day: "numeric", month: "short" }).format(d).replace(" de ", " ")}
            </Link>
          ))}
        </div>
        {slots.length === 0 ? (
          <p className="mt-6 text-zinc-600">No hay horarios libres este día</p>
        ) : (
          <ul className="mt-6 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {slots.map((s) => (
              <li key={s.toISOString()}>
                <Link
                  href={`${q}&date=${date}&slot=${encodeURIComponent(s.toISOString())}`}
                  className="block rounded-lg border border-zinc-300 py-3 text-center hover:border-emerald-600 hover:text-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600"
                >
                  {fmt(s, { hour: "2-digit", minute: "2-digit", hour12: false })}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </>
    );
  }

  const crumb = "text-emerald-700 underline underline-offset-2";
  return (
    <main className="mx-auto max-w-lg bg-white px-4 py-8">
      {slug === "barberia-demo" && (
        <p role="note" className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Esto es una demo: no escribas datos reales. Se reinicia cada día.
        </p>
      )}
      <h1 className="font-display text-2xl font-bold">{biz.name}</h1>
      <nav aria-label="Pasos" className="mt-2 text-sm text-zinc-600">
        {service ? (
          <>
            <Link href={base} className={crumb}>Servicios</Link>
            {" / "}
            {staff ? (
              <>
                <Link href={`${base}?service=${service.id}`} className={crumb}>{service.name}</Link>
                {" / "}
                {slotDate ? (
                  <>
                    <Link href={`${base}?service=${service.id}&staff=${staff.id}&date=${date}`} className={crumb}>{staff.name}</Link>
                    {" / Confirmar"}
                  </>
                ) : (
                  staff.name
                )}
              </>
            ) : (
              service.name
            )}
          </>
        ) : (
          "Reserva tu cita"
        )}
      </nav>
      <div className="mt-6">{step}</div>
    </main>
  );
}

export default function Page(props: React.ComponentProps<typeof Content>) {
  return (
    <Suspense fallback={<p className="p-8 text-zinc-600">Cargando...</p>}>
      <Content {...props} />
    </Suspense>
  );
}
