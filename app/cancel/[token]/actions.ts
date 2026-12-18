"use server";

import { notFound, redirect } from "next/navigation";
import { publicClient } from "@/lib/supabase/public";
import { UUID } from "@/lib/uuid";

export async function cancel(token: string) {
  if (!UUID.test(token)) notFound();
  const { data } = await publicClient().rpc("cancel_appointment", { p_token: token });
  redirect(`/cancel/${token}?r=${encodeURIComponent(String(data ?? "error"))}`);
}
