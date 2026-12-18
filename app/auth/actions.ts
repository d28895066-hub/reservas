"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { publicClient } from "@/lib/supabase/public";

export type AuthState = { error?: string; message?: string };

const str = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: str(formData, "email").trim(),
    password: str(formData, "password"),
  });
  if (error) return { error: "Email o contraseña incorrectos" };
  redirect("/dashboard");
}

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = str(formData, "email").trim();
  const password = str(formData, "password");
  const business_name = str(formData, "business_name").trim();
  const slug = str(formData, "slug").trim().toLowerCase();

  if (password.length < 8) return { error: "La contraseña debe tener al menos 8 caracteres" };
  if (business_name.length < 1 || business_name.length > 80)
    return { error: "El nombre del negocio debe tener entre 1 y 80 caracteres" };
  if (!/^[a-z0-9-]{3,40}$/.test(slug))
    return { error: "El enlace solo puede tener minúsculas, números y guiones (3 a 40)" };

  const slugTaken = async () => !!(await publicClient().from("businesses").select("id").eq("slug", slug).maybeSingle()).data;
  if (await slugTaken()) return { error: "Ese enlace ya está en uso" };

  const origin = (await headers()).get("origin") ?? "";
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { business_name, slug }, emailRedirectTo: `${origin}/dashboard` },
  });
  if (error) {
    // otra persona tomó el enlace entre la comprobación y el alta (el trigger falla con "Database error")
    if (error.code !== "user_already_exists" && (await slugTaken())) return { error: "Ese enlace ya está en uso" };
    return {
      error:
        error.code === "user_already_exists"
          ? "Ya existe una cuenta con ese email"
          : `No pudimos crear la cuenta: ${error.message}`,
    };
  }
  if (data.session) redirect("/dashboard");
  return { message: "Te enviamos un email para confirmar tu cuenta." };
}

export async function loginDemo() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: process.env.DEMO_EMAIL!,
    password: process.env.DEMO_PASSWORD!,
  });
  if (error) redirect("/login");
  redirect("/dashboard");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
