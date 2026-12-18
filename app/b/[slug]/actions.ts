"use server";

import { redirect } from "next/navigation";
import { publicClient } from "@/lib/supabase/public";

const MESSAGES: Record<string, string> = {
  slot_taken: "Ese horario ya se ocupó, elige otro",
  in_past: "Ese horario no está disponible",
  outside_hours: "Ese horario no está disponible",
  invalid_input: "Revisa tus datos",
};

export async function book(_prev: { error: string } | null, formData: FormData): Promise<{ error: string } | null> {
  const f = (k: string) => String(formData.get(k) ?? "");
  const slug = f("slug");
  const { data, error } = await publicClient().rpc("book_appointment", {
    p_slug: slug,
    p_service_id: f("service"),
    p_staff_id: f("staff"),
    p_starts_at: f("slot"),
    p_name: f("name").trim(),
    p_phone: f("phone").trim(),
    p_email: f("email").trim(),
  });
  if (error || !data) return { error: MESSAGES[error?.message ?? ""] ?? "Algo salió mal, intenta de nuevo" };
  redirect(`/b/${encodeURIComponent(slug)}/ok?token=${data}`);
}
