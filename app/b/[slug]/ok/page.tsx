import { Suspense } from "react";
import { notFound } from "next/navigation";
import { publicClient } from "@/lib/supabase/public";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function Content({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  if (!token || !UUID.test(token)) notFound();
  const { data } = await publicClient().rpc("get_appointment_by_token", { p_token: token });
  const a = data?.[0];
  if (!a) notFound();
  const when = new Intl.DateTimeFormat("es-MX", { timeZone: a.timezone, dateStyle: "full", timeStyle: "short" }).format(new Date(a.starts_at));
  return (
    <main className="mx-auto max-w-lg bg-white px-4 py-8">
      <h1 className="text-2xl font-bold text-emerald-700">¡Cita confirmada!</h1>
      <dl className="mt-4 space-y-1 rounded-xl bg-zinc-50 p-4 text-sm">
        <div><dt className="inline text-zinc-600">Negocio: </dt><dd className="inline font-medium">{a.business_name}</dd></div>
        <div><dt className="inline text-zinc-600">Servicio: </dt><dd className="inline font-medium">{a.service_name}</dd></div>
        <div><dt className="inline text-zinc-600">Con: </dt><dd className="inline font-medium">{a.staff_name}</dd></div>
        <div><dt className="inline text-zinc-600">Cuándo: </dt><dd className="inline font-medium">{when}</dd></div>
      </dl>
      <p className="mt-6 text-sm text-zinc-700">
        <a href={`/cancel/${token}`} className="text-emerald-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-emerald-600">
          Guarda este enlace para cancelar
        </a>
      </p>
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
