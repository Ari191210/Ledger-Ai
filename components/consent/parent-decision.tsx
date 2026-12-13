"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { respondConsent } from "@/app/consent/actions";

const LABEL = { grant: "I'm their parent or guardian, and I approve", decline: "Decline", withdraw: "Withdraw consent" };
const DECISION = { grant: "granted", decline: "declined", withdraw: "withdrawn" } as const;

export function ParentDecision({ token, actions }: { token: string; actions: ("grant" | "decline" | "withdraw")[] }) {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function answer(a: keyof typeof DECISION) {
    setErr(null);
    start(async () => {
      const res = await respondConsent(token, DECISION[a]);
      if ("error" in res) setErr(res.error);
      else router.refresh();
    });
  }

  return (
    <div className="mt-6 space-y-2">
      {actions.map((a) => (
        <Button
          key={a}
          variant={a === "grant" ? "primary" : "secondary"}
          onClick={() => answer(a)}
          disabled={pending}
          className="w-full"
        >
          {LABEL[a]}
        </Button>
      ))}
      {err && <p role="alert" className="text-xs text-negative">{err}</p>}
    </div>
  );
}
