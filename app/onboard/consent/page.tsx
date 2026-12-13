import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SplitLayout } from "@/components/auth/split-layout";
import { ConsentWait } from "@/components/consent/consent-wait";
import { consentSatisfied } from "@/lib/consent/server";
import { currentConsentState } from "@/lib/consent/rules";
import { maskEmail } from "@/lib/auth/mfa";
import { presetFor } from "@/lib/syllabus/preset";

/**
 * Where an under-18 student waits for a parent's yes. The (app) layout sends
 * them here while the database still says no (migration 0022), and sends them
 * on once it says yes.
 */
export default async function ConsentPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded_at, guardian_email, grade, board, stream, target_exam")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.onboarded_at) redirect("/onboard");

  if (await consentSatisfied(supabase)) {
    // Allowed now. Offer the syllabus checklist if we have one for them and
    // they have not set a syllabus up yet; otherwise straight in.
    const { count } = await supabase
      .from("syllabus_topics")
      .select("id", { count: "exact", head: true })
      .eq("user_id", user.id);
    redirect(presetFor(profile) && !count ? "/onboard/syllabus" : "/dashboard");
  }

  const { data: rows } = await supabase
    .from("parental_consents")
    .select("status, guardian_email, requested_at")
    .eq("user_id", user.id)
    .order("requested_at", { ascending: false })
    .limit(5);

  const state = currentConsentState(rows ?? []);
  const sentTo = rows?.[0]?.guardian_email ?? profile.guardian_email ?? "";

  return (
    <SplitLayout form="lg">
      <ConsentWait
        state={state}
        sentToMasked={sentTo ? maskEmail(sentTo) : ""}
        requestedAt={rows?.[0]?.requested_at ?? null}
      />
    </SplitLayout>
  );
}
