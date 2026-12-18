import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { publicClient } from "@/lib/supabase/public";
import { cancel } from "./actions";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ r?: string }>;
}) {
  const { token } = await params;
  const { r } = await searchParams;
  if (!UUID.test(token)) notFound();
  const { data } = await publicClient().rpc("get_appointment_by_token", { p_token: token });
  const a = data?.[0];
  if (!a) notFound();

  const when = new Intl.DateTimeFormat("es-MX", { timeZone: a.timezone, dateStyle: "full", timeStyle: "short" }).format(new Date(a.starts_at));
  const cancelled = a.status === "cancelled" || a.status === "canceled";
  const past = new Date(a.starts_at) <= new Date();
  const msg =
    r === "ok" ? "Tu cita fue cancelada"
    : r === "already_cancelled" || (cancelled && !r) ? "Esta cita ya estaba cancelada"
    : r === "in_past" ? "Ya no se puede cancelar una cita pasada"
    : r ? "Algo salió mal, intenta de nuevo"
    : null;

  return (
    <main className="mx-auto max-w-lg bg-white px-4 py-8">
      <h1 className="text-2xl font-bold">{a.business_name}</h1>
      <dl className="mt-4 space-y-1 rounded-xl bg-zinc-50 p-4 text-sm">
        <div><dt className="inline text-zinc-600">Servicio: </dt><dd className="inline font-medium">{a.service_name}</dd></div>
        <div><dt className="inline text-zinc-600">Con: </dt><dd className="inline font-medium">{a.staff_name}</dd></div>
        <div><dt className="inline text-zinc-600">Cuándo: </dt><dd className="inline font-medium">{when}</dd></div>
      </dl>
      {msg && <p role="status" className="mt-4 rounded-lg bg-zinc-100 px-3 py-2 text-sm font-medium">{msg}</p>}
      {!msg && a.status === "booked" && !past && (
        <form action={cancel.bind(null, token)} className="mt-6">
          <button className="w-full rounded-lg bg-red-600 px-4 py-3 text-base font-semibold text-white hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600">
            Cancelar cita
          </button>
        </form>
      )}
      {!msg && a.status === "booked" && past && <p className="mt-4 text-sm text-zinc-600">Ya no se puede cancelar una cita pasada</p>}
      <Link href={`/b/${a.slug}`} className="mt-6 inline-block text-emerald-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-emerald-600">
        Reservar otra cita
      </Link>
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
