"use client";

import { useActionState } from "react";
import { book } from "./actions";

const input =
  "mt-1 block w-full rounded-lg border border-zinc-300 px-3 py-3 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600";

export default function BookingForm({ slug, service, staff, slot }: { slug: string; service: string; staff: string; slot: string }) {
  const [state, action, pending] = useActionState(book, null);
  return (
    <form action={action} className="mt-6 space-y-4">
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="service" value={service} />
      <input type="hidden" name="staff" value={staff} />
      <input type="hidden" name="slot" value={slot} />
      <label className="block text-sm font-medium text-zinc-700">
        Nombre
        <input name="name" required autoComplete="name" className={input} />
      </label>
      <label className="block text-sm font-medium text-zinc-700">
        Teléfono
        <input name="phone" type="tel" required autoComplete="tel" className={input} />
      </label>
      <label className="block text-sm font-medium text-zinc-700">
        Email
        <input name="email" type="email" required autoComplete="email" className={input} />
      </label>
      {state?.error && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-lg bg-emerald-600 px-4 py-3 text-base font-semibold text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-60"
      >
        {pending ? "Enviando..." : "Confirmar cita"}
      </button>
    </form>
  );
}
