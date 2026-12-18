import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { logout } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";
import ActionError from "./ActionError";

const link = "rounded-lg px-3 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600";

async function Header() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: biz } = await supabase.rpc("my_business").select("name, slug").maybeSingle();
  return (
    <header className="border-b border-zinc-200 bg-white">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3">
        <p className="font-display text-lg font-semibold">{biz?.name ?? "Tu negocio"}</p>
        <div className="flex items-center gap-2 text-sm">
          {biz && (
            <a href={`/b/${biz.slug}`} target="_blank" rel="noreferrer" className="text-emerald-700 underline underline-offset-2">
              Ver mi página pública
            </a>
          )}
          <form action={logout}>
            <button className="rounded-lg border border-zinc-300 px-3 py-2 hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600">
              Cerrar sesión
            </button>
          </form>
        </div>
      </div>
      <nav aria-label="Panel" className="mx-auto flex max-w-4xl gap-1 px-3 pb-2">
        <Link href="/dashboard" className={link}>Citas</Link>
        <Link href="/dashboard/new" className={link}>Nueva cita</Link>
        <Link href="/dashboard/settings" className={link}>Configuración</Link>
      </nav>
    </header>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex-1 bg-white text-zinc-900">
      <Suspense fallback={<div className="h-24 border-b border-zinc-200" />}>
        <Header />
      </Suspense>
      <div className="mx-auto max-w-4xl px-4 py-6">
        <Suspense fallback={null}>
          <ActionError />
        </Suspense>
        {children}
      </div>
    </div>
  );
}
