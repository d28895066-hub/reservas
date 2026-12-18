"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, type AuthState } from "@/app/auth/actions";

export default function LoginPage() {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, {});
  return (
    <main className="mx-auto w-full max-w-sm flex-1 bg-white px-6 py-16 text-zinc-900">
      <h1 className="mb-6 text-2xl font-semibold">Iniciar sesión</h1>
      <form action={action} className="space-y-4">
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">Email</label>
          <input id="email" name="email" type="email" required autoComplete="email"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
        </div>
        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium">Contraseña</label>
          <input id="password" name="password" type="password" required autoComplete="current-password"
            className="w-full rounded-lg border border-zinc-300 px-3 py-2" />
        </div>
        {state.error && <p role="alert" className="text-sm text-red-600">{state.error}</p>}
        <button disabled={pending}
          className="w-full rounded-lg bg-emerald-600 px-4 py-2.5 font-medium text-white hover:bg-emerald-700 disabled:opacity-60">
          {pending ? "Entrando…" : "Entrar"}
        </button>
      </form>
      <p className="mt-6 text-sm text-zinc-600">
        ¿No tienes cuenta? <Link href="/signup" className="text-emerald-700 underline">Crear cuenta</Link>
      </p>
    </main>
  );
}
