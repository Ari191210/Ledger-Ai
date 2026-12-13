"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { validateFeedback } from "@/lib/feedback/validate";

type Result = { ok: true } | { error: string };

/**
 * Saves one message from the feedback button, as the signed-in student, under
 * their own RLS. The table refuses it for an under-18 without a parent's
 * consent (0023), but such a student never sees the app shell, so the button
 * is not reachable for them in the first place.
 */
export async function sendFeedbackAction(input: { message: string; page?: string | null }): Promise<Result> {
  const checked = validateFeedback(input.message, input.page);
  if (!checked.ok) return { error: checked.error };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { error } = await supabase
    .from("feedback")
    .insert({ user_id: user.id, message: checked.message, page: checked.page });
  if (error) {
    console.error("[feedback] insert failed:", error.code, error.message);
    return { error: "That didn't send. Try again in a minute." };
  }
  return { ok: true };
}
