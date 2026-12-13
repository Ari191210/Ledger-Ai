import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { SplitLayout } from "@/components/auth/split-layout";
import { PresetSyllabusForm } from "@/components/syllabus/preset-syllabus-form";
import { consentSatisfied } from "@/lib/consent/server";
import { presetFor } from "@/lib/syllabus/preset";
import { CBSE_SESSION } from "@/lib/syllabus/cbse-pcm";

/**
 * First run, step two: tick the chapters you've already done. One screen, and
 * the coverage pillar has a real number before the first past paper is logged.
 */
export default async function SyllabusSetupPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("onboarded_at, grade, board, stream, target_exam")
    .eq("id", user.id)
    .maybeSingle();
  if (!profile?.onboarded_at) redirect("/onboard");
  // Outside the (app) layout, so the consent gate is asked here too.
  if (!(await consentSatisfied(supabase))) redirect("/onboard/consent");

  const preset = presetFor(profile);
  if (!preset) redirect("/dashboard");

  const { count } = await supabase
    .from("syllabus_topics")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);
  if (count) redirect("/tools/syllabus");

  return (
    <SplitLayout form="lg">
      <PresetSyllabusForm label={preset.label} session={CBSE_SESSION} topics={preset.topics} />
    </SplitLayout>
  );
}
