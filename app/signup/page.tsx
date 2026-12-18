"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signup, type AuthState } from "@/app/auth/actions";

const input = "w-full rounded-lg border border-zinc-300 px-3 py-2";

export default function SignupPage() {
  const [state, action, pending] = useActionState<AuthState, FormData>(signup, {});
  const [slug, setSlug] = useState("");
  return (
    <main className="mx-auto w-full max-w-sm flex-1 bg-white px-6 py-16 text-zinc-900">
      <h1 className="mb-6 text-2xl font-semibold">Crear cuenta</h1>
      <form action={action} className="space-y-4">
        <div>
          <label htmlFor="business_name" className="mb-1 block text-sm font-medium">Nombre del negocio</label>
          <input id="business_name" name="business_name" required maxLength={80} className={input} />
        </div>
        <div>
          <label htmlFor="slug" className="mb-1 block text-sm font-medium">Enlace de tu página</label>
          <input id="slug" name="slug" required minLength={3} maxLength={40} value={slug}
            onChange={(e) => setSlug(e.target.value)} aria-describedby="slug-preview" className={input} />
          <p id="slug-preview" className="mt-1 text-sm text-zinc-600">
            Tu página: /b/{slug.trim().toLowerCase() || "<enlace>"}
          </p>
        </div>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email" className={input} />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium">Contraseña (mínimo 8 caracteres)</label>
          <input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" className={input} />
        </div>
        {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        {state.message && <p role="alert" className="text-sm text-emerald-700">{state.message}</p>}
        <button disabled={pending}
          className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
          {pending ? "Creando…" : "Crear cuenta"}
        </button>
      </form>
      <p className="mt-6 text-sm text-zinc-600">
        ¿Ya tienes cuenta? <Link href="/login" className="text-emerald-700 underline">Iniciar sesión</Link>
      </p>
    </main>
  );
}
