"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isUnder18 } from "@/lib/age";
import { validateGuardianEmail } from "@/lib/consent/rules";
import { requestParentalConsent } from "@/lib/consent/server";

/** Send the parent a fresh link, to the same address or a corrected one. */
export async function resendConsent(rawEmail: string): Promise<{ ok: true } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("date_of_birth")
    .eq("id", user.id)
    .maybeSingle();
  // Only a student the gate applies to has anything to resend.
  if (!isUnder18(profile?.date_of_birth)) return { error: "Your account doesn't need a parent's consent." };

  const g = validateGuardianEmail(rawEmail, user.email);
  if (!g.ok) return { error: g.error };

  const { error } = await supabase.from("profiles").update({ guardian_email: g.value }).eq("id", user.id);
  if (error) return { error: error.message };

  return requestParentalConsent(user.id, user.email ?? "", g.value);
}
