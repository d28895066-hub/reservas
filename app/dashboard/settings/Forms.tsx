"use client";

import { useActionState } from "react";
import { addTimeOff, deleteService, saveHours, saveService, saveStaff, type FormState } from "../actions";

const input = "block w-full rounded-lg border border-zinc-300 px-3 py-2 text-base focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600";
const primary = "rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600 disabled:opacity-60";
const lbl = "block text-sm font-medium text-zinc-700";

function Msg({ state }: { state: FormState }) {
  if (state?.error) return <p role="alert" className="text-sm text-red-700">{state.error}</p>;
  if (state?.saved) return <p role="status" className="text-sm text-emerald-700">Guardado</p>;
  return null;
}

type Service = { id: string; name: string; duration_min: number; price: number | string; active: boolean };

export function ServiceForm({ service }: { service?: Service }) {
  const [state, action, pending] = useActionState(saveService, null);
  return (
    <form action={action} className="grid gap-3 rounded-xl border border-zinc-200 p-4 sm:grid-cols-[1fr_7rem_7rem] ">
      {service && <input type="hidden" name="id" value={service.id} />}
      <label className={lbl}>Nombre<input name="name" required maxLength={80} defaultValue={service?.name} className={input} /></label>
      <label className={lbl}>Duración (min)<input name="duration_min" type="number" required min={5} max={480} defaultValue={service?.duration_min ?? 30} className={input} /></label>
      <label className={lbl}>Precio<input name="price" type="number" required min={0} step="0.01" defaultValue={service ? Number(service.price) : 0} className={input} /></label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-3">
        <label className="flex items-center gap-2 text-sm"><input name="active" type="checkbox" defaultChecked={service?.active ?? true} className="size-4 accent-emerald-600" />Activo</label>
        <button disabled={pending} className={primary}>{service ? "Guardar" : "Crear servicio"}</button>
        {service && (
          <button formAction={deleteService} className="rounded-lg border border-zinc-300 px-3 py-2 text-sm hover:bg-zinc-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-600">
            Eliminar
          </button>
        )}
        <Msg state={state} />
      </div>
    </form>
  );
}

export function StaffForm({ staff }: { staff?: { id: string; name: string; active: boolean } }) {
  const [state, action, pending] = useActionState(saveStaff, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-200 p-4">
      {staff && <input type="hidden" name="id" value={staff.id} />}
      <label className={`${lbl} min-w-48 flex-1`}>Nombre<input name="name" required maxLength={80} defaultValue={staff?.name} className={input} /></label>
      <label className="flex items-center gap-2 py-2 text-sm"><input name="active" type="checkbox" defaultChecked={staff?.active ?? true} className="size-4 accent-emerald-600" />Activo</label>
      <button disabled={pending} className={primary}>{staff ? "Guardar" : "Crear empleado"}</button>
      <Msg state={state} />
    </form>
  );
}

export function HoursForm({ staffId, weekday, label, value }: { staffId: string; weekday: number; label: string; value: string }) {
  const [state, action, pending] = useActionState(saveHours, null);
  const id = `h-${staffId}-${weekday}`;
  return (
    <form action={action} className="grid items-center gap-x-3 gap-y-1 sm:grid-cols-[6rem_1fr_auto]">
      <input type="hidden" name="staffId" value={staffId} />
      <input type="hidden" name="weekday" value={weekday} />
      <label htmlFor={id} className="text-sm font-medium text-zinc-700">{label}</label>
      <input id={id} name="ranges" defaultValue={value} placeholder="Descanso. Ej: 10:00-14:00, 15:00-19:00" className={input} />
      <button disabled={pending} className={primary}>Guardar</button>
      <div className="sm:col-start-2 sm:col-span-2 empty:hidden"><Msg state={state} /></div>
    </form>
  );
}

export function TimeOffForm({ staff }: { staff: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(addTimeOff, null);
  return (
    <form action={action} className="flex flex-wrap items-end gap-3 rounded-xl border border-zinc-200 p-4">
      <label className={lbl}>Empleado
        <select name="staffId" required className={input}>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      </label>
      <label className={lbl}>Fecha<input name="day" type="date" required className={input} /></label>
      <button disabled={pending} className={primary}>Añadir día libre</button>
      <Msg state={state} />
    </form>
  );
}
