"use server";

import { redirect } from "next/navigation";
import { publicClient } from "@/lib/supabase/public";

export async function cancel(token: string) {
  const { data } = await publicClient().rpc("cancel_appointment", { p_token: token });
  redirect(`/cancel/${token}?r=${encodeURIComponent(String(data ?? "error"))}`);
}
