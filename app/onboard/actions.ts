"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { validateOnboarding } from "@/lib/onboarding";
import { isUnder18 } from "@/lib/age";
import { validateGuardianEmail } from "@/lib/consent/rules";
import { requestParentalConsent } from "@/lib/consent/server";
import { presetFor } from "@/lib/syllabus/preset";

export async function completeOnboarding(raw: {
  grade?: string;
  board?: string;
  stream?: string | null;
  target_exam?: string;
  date_of_birth?: string;
  guardian_email?: string;
}): Promise<{ error: string } | void> {
  const parsed = validateOnboarding(raw);
  if (!parsed.ok) return { error: parsed.error };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  // Under 18: a parent's email is required, checked here and not only in the
  // form, because the database will refuse this student's study data until
  // that parent says yes (migration 0022).
  const minor = isUnder18(parsed.value.date_of_birth);
  let guardian_email: string | null = null;
  if (minor) {
    const g = validateGuardianEmail(raw.guardian_email, user.email);
    if (!g.ok) return { error: g.error };
    guardian_email = g.value;
  }

  const { error } = await supabase
    .from("profiles")
    .update({ ...parsed.value, guardian_email, onboarded_at: new Date().toISOString() })
    .eq("id", user.id);
  if (error) return { error: error.message };

  if (minor && guardian_email) {
    // The profile is saved either way. If the email fails, the waiting page
    // says so and offers to resend; nothing is lost.
    await requestParentalConsent(user.id, user.email ?? "", guardian_email);
    redirect("/onboard/consent");
  }

  redirect(presetFor(parsed.value) ? "/onboard/syllabus" : "/dashboard");
}
