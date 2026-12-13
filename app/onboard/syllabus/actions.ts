"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { presetFor, topicKey } from "@/lib/syllabus/preset";

/**
 * Save the ready-made chapter list, with the chapters the student ticked as
 * already covered. The list itself is rebuilt here from their profile: the
 * browser only says which keys are ticked, so it cannot add chapters of its own.
 */
export async function savePresetSyllabus(coveredKeys: string[]): Promise<{ error: string } | void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("grade, board, stream, target_exam")
    .eq("id", user.id)
    .maybeSingle();
  const preset = presetFor(profile);
  if (!preset) return { error: "We don't have a ready-made list for your board and stream yet." };

  const covered = new Set(Array.isArray(coveredKeys) ? coveredKeys.filter((k) => typeof k === "string") : []);
  const rows = preset.topics.map((t) => ({
    user_id: user.id,
    subject: t.subject,
    topic: t.topic,
    position: t.position,
    covered: covered.has(topicKey(t)),
  }));

  // ignoreDuplicates: a chapter the student already has (typed in by hand, or a
  // second click on Save) keeps its own covered tick instead of being reset.
  // If the database refuses (a student under 18 without a parent's consent),
  // the error comes back here and nothing is written.
  const { error } = await supabase
    .from("syllabus_topics")
    .upsert(rows, { onConflict: "user_id,subject,topic", ignoreDuplicates: true });
  if (error) return { error: "Couldn't save your syllabus. Try again." };

  revalidatePath("/dashboard");
  redirect("/dashboard");
}
