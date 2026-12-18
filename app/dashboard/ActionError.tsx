"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const MESSAGES: Record<string, string> = {
  status: "No se pudo cambiar el estado de la cita. Recarga la página e inténtalo de nuevo.",
  service: "No se pudo quitar el servicio. Recarga la página e inténtalo de nuevo.",
  timeoff: "No se pudo quitar el día libre. Recarga la página e inténtalo de nuevo.",
};

/** Aviso para las acciones del panel que fallan (ver failBack en ./actions). */
export default function ActionError() {
  const params = useSearchParams();
  const pathname = usePathname();
  const message = MESSAGES[params.get("error") ?? ""];
  if (!message) return null;
  const rest = new URLSearchParams(params);
  rest.delete("error");
  const close = rest.size ? `${pathname}?${rest}` : pathname;
  return (
    <div role="alert" className="mb-4 flex items-start justify-between gap-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-800">
      <p>{message}</p>
      <Link href={close} className="shrink-0 font-medium underline underline-offset-2">Cerrar</Link>
    </div>
  );
}
