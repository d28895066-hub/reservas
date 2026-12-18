"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isDate } from "@/lib/dates";
import { parseRanges } from "@/lib/hours";

export type FormState = { error?: string; saved?: boolean } | null;

import { UUID } from "@/lib/uuid";
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const refresh = () => revalidatePath("/dashboard", "layout");

/** Negocio del usuario con sesión; nunca se confía en un business_id del formulario. */
async function myBusiness() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: business } = await supabase.rpc("my_business").select("id, slug, timezone").maybeSingle();
  if (!business) redirect("/login");
  return { supabase, business };
}

/** Acciones sin estado de formulario: el fallo vuelve a la página de origen con ?error=. */
async function failBack(code: "status" | "service" | "timeoff"): Promise<never> {
  const back = new URL((await headers()).get("referer") ?? "/dashboard", "http://local");
  back.searchParams.set("error", code);
  redirect(back.pathname + back.search); // solo la ruta: nunca a otro dominio
}

const BOOK_ERRORS: Record<string, string> = {
  slot_taken: "Ese horario ya se ocupó, elige otro",
  in_past: "Ese horario no está disponible",
  outside_hours: "Ese horario no está disponible",
  invalid_input: "Revisa los datos",
};

export async function setStatus(formData: FormData) {
  const id = str(formData, "id");
  const status = str(formData, "status");
  if (!UUID.test(id) || (status !== "cancelled" && status !== "no_show")) return;
  const { supabase, business } = await myBusiness();
  const { data, error } = await supabase.from("appointments").update({ status }).eq("id", id).eq("business_id", business.id).select("id");
  if (error || !data?.length) await failBack("status");
  refresh();
}

export async function createManual(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, business } = await myBusiness();
  const slot = str(formData, "slot");
  const name = str(formData, "name");
  const phone = str(formData, "phone");
  const email = str(formData, "email");
  if (!name || !phone || !email || isNaN(Date.parse(slot))) return { error: BOOK_ERRORS.invalid_input };
  const { data, error } = await supabase.rpc("book_appointment", {
    p_slug: business.slug,
    p_service_id: str(formData, "service"),
    p_staff_id: str(formData, "staff"),
    p_starts_at: slot,
    p_name: name,
    p_phone: phone,
    p_email: email,
  });
  if (error || !data) return { error: BOOK_ERRORS[error?.message ?? ""] ?? "Algo salió mal, intenta de nuevo" };
  refresh();
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: business.timezone }).format(new Date(slot));
  redirect(`/dashboard?date=${day}`);
}

export async function saveService(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, business } = await myBusiness();
  const id = str(formData, "id");
  const name = str(formData, "name");
  const duration = Number(str(formData, "duration_min"));
  const price = Number(str(formData, "price") || "0");
  if (name.length < 1 || name.length > 80) return { error: "El nombre debe tener entre 1 y 80 caracteres" };
  if (!Number.isInteger(duration) || duration < 5 || duration > 480) return { error: "La duración debe ser de 5 a 480 minutos" };
  if (!Number.isFinite(price) || price < 0 || price > 99_999_999) return { error: "El precio debe ser 0 o más" };
  const row = { name, duration_min: duration, price, active: formData.get("active") === "on" };
  const { error } = id
    ? UUID.test(id) ? await supabase.from("services").update(row).eq("id", id).eq("business_id", business.id) : { error: true }
    : await supabase.from("services").insert({ ...row, business_id: business.id });
  if (error) return { error: "No se pudo guardar el servicio" };
  refresh();
  return { saved: true };
}

export async function deleteService(formData: FormData) {
  const id = str(formData, "id");
  if (!UUID.test(id)) return;
  const { supabase, business } = await myBusiness();
  const { count, error } = await supabase.from("appointments").select("id", { count: "exact", head: true }).eq("service_id", id).eq("business_id", business.id);
  if (error || count === null) await failBack("service");
  const deactivate = () => supabase.from("services").update({ active: false }).eq("id", id).eq("business_id", business.id).select("id");
  // un servicio con citas no se puede borrar (FK restrict): se desactiva en su lugar
  let res = count! > 0 ? await deactivate() : await supabase.from("services").delete().eq("id", id).eq("business_id", business.id).select("id");
  if (res.error && count === 0) res = await deactivate(); // carrera: alguien reservó entre el conteo y el borrado
  if (res.error || !res.data?.length) await failBack("service");
  refresh();
}

export async function saveStaff(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, business } = await myBusiness();
  const id = str(formData, "id");
  const name = str(formData, "name");
  if (name.length < 1 || name.length > 80) return { error: "El nombre debe tener entre 1 y 80 caracteres" };
  const row = { name, active: formData.get("active") === "on" };
  const { error } = id
    ? UUID.test(id) ? await supabase.from("staff").update(row).eq("id", id).eq("business_id", business.id) : { error: true }
    : await supabase.from("staff").insert({ ...row, business_id: business.id });
  if (error) return { error: "No se pudo guardar el empleado" };
  refresh();
  return { saved: true };
}

async function ownStaff(staffId: string) {
  const { supabase, business } = await myBusiness();
  if (!UUID.test(staffId)) return { supabase, ok: false };
  const { data } = await supabase.from("staff").select("id").eq("id", staffId).eq("business_id", business.id).maybeSingle();
  return { supabase, ok: !!data };
}

export async function saveHours(_prev: FormState, formData: FormData): Promise<FormState> {
  const staffId = str(formData, "staffId");
  const weekday = Number(str(formData, "weekday"));
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) return { error: "Día inválido" };
  const parsed = parseRanges(str(formData, "ranges"));
  if (!parsed.ok) return { error: parsed.error };
  const { supabase, ok } = await ownStaff(staffId);
  if (!ok) return { error: "Empleado no encontrado" };

  const { data: old } = await supabase.from("working_hours").select("id").eq("staff_id", staffId).eq("weekday", weekday);
  if (parsed.ranges.length) {
    const { error } = await supabase.from("working_hours").insert(
      parsed.ranges.map((r) => ({ staff_id: staffId, weekday, start_time: r.start, end_time: r.end })),
    );
    if (error) return { error: "No se pudo guardar el horario" };
  }
  // los tramos viejos se borran después de insertar los nuevos: si el insert falla no se pierde nada
  const oldIds = (old ?? []).map((o) => o.id);
  if (oldIds.length) await supabase.from("working_hours").delete().in("id", oldIds);
  refresh();
  return { saved: true };
}

export async function addTimeOff(_prev: FormState, formData: FormData): Promise<FormState> {
  const staffId = str(formData, "staffId");
  const day = str(formData, "day");
  if (!isDate(day)) return { error: "Elige una fecha válida" };
  const { supabase, ok } = await ownStaff(staffId);
  if (!ok) return { error: "Empleado no encontrado" };
  const { error } = await supabase.from("time_off").insert({ staff_id: staffId, day });
  if (error) return { error: error.code === "23505" ? "Ese día ya está marcado como libre" : "No se pudo guardar el día libre" };
  refresh();
  return { saved: true };
}

export async function removeTimeOff(formData: FormData) {
  const id = str(formData, "id");
  if (!UUID.test(id)) return;
  const { supabase } = await myBusiness();
  const { data, error } = await supabase.from("time_off").delete().eq("id", id).select("id"); // RLS: solo filas de empleados del dueño
  if (error || !data?.length) await failBack("timeoff");
  refresh();
}
