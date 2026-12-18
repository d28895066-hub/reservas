import { Suspense } from "react";
import { redirect } from "next/navigation";
import { logout } from "@/app/auth/actions";
import { createClient } from "@/lib/supabase/server";

// PROVISIONAL: otra tarea reemplaza este panel.
export default function DashboardPage() {
  return (
    <Suspense fallback={<p className="p-6 text-zinc-600">Cargando…</p>}>
      <Panel />
    </Suspense>
  );
}

async function Panel() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: business } = await supabase.from("businesses").select("name").eq("owner_id", user.id).maybeSingle();

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 bg-white px-6 py-12 text-zinc-900">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Panel de {business?.name ?? "tu negocio"}</h1>
        <form action={logout}>
          <button className="rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-50">Cerrar sesión</button>
        </form>
      </div>
    </main>
  );
}
