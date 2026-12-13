"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { Search, LogOut, Volume2, VolumeX } from "lucide-react";
import { isSoundOn, setSoundOn, playClick } from "@/lib/sound";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { FeedbackButton } from "@/components/feedback/feedback-button";

/** Layout effect on the client, plain effect on the server, so the pre-paint
 *  read below does not trip React's SSR warning. */
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export function TopBar({
  email,
  stats,
}: {
  email: string;
  /** The streak and score chips, streamed in so the shell never waits on them. */
  stats?: React.ReactNode;
}) {
  const [sound, setSound] = useState(true);
  // The preference is in localStorage, which the server cannot see, so this
  // cannot move into the useState initialiser without a hydration mismatch.
  // Before paint rather than after: a student who muted the UI last visit
  // should not watch the speaker icon cross itself out after the bar has
  // already drawn. The setState warning is knowingly kept for that.
  useIsoLayoutEffect(() => setSound(isSoundOn()), []);

  return (
    <header className="sticky top-0 z-30 flex h-12 items-center gap-3 border-b border-border bg-bg/85 px-4 backdrop-blur lg:px-6">
      {/* the icon rail (with the brand mark) is hidden below md, this
          fills that gap on mobile so there's still a sense of place */}
      <div className="flex items-center gap-2 md:hidden">
        <span className="u-led" />
        <span className="u-brand text-sm text-text">StudyLedger</span>
      </div>

      <div className="relative hidden max-w-[220px] flex-1 md:block">
        <Search
          size={14}
          className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-text-3"
        />
        <input
          type="search"
          aria-label="Search your ledger"
          placeholder="Search"
          className="h-8 w-full rounded-md border border-border bg-surface pl-7 pr-2.5 text-sm text-text outline-none placeholder:text-text-3 focus:border-accent"
        />
      </div>

      {/* persistent readouts, your ledger follows you */}
      <div className="ml-auto flex items-center gap-2">
        <div data-tour="chips" className="flex items-center gap-2">
          {stats}
        </div>

        <span className="mx-1 h-4 w-px bg-border" />

        <FeedbackButton />
        <ThemeToggle />
        <button
          onClick={() => {
            const next = !sound;
            setSoundOn(next);
            setSound(next);
            if (next) playClick("soft");
          }}
          title={sound ? "Sound on" : "Sound off"}
          aria-label={sound ? "Mute UI sounds" : "Unmute UI sounds"}
          className="u-tap grid size-8 place-items-center rounded-md text-text-3 hover:bg-surface-2 hover:text-text"
        >
          {sound ? <Volume2 size={15} /> : <VolumeX size={15} />}
        </button>

        <span className="mx-1 hidden text-xs text-text-3 md:block">{email}</span>

        <form action="/auth/signout" method="post">
          <button
            type="submit"
            title="Sign out"
            aria-label="Sign out"
            onPointerDown={() => playClick("tap")}
            className="u-tap grid size-8 place-items-center rounded-md text-text-3 hover:bg-surface-2 hover:text-text"
          >
            <LogOut size={15} />
          </button>
        </form>
      </div>
    </header>
  );
}
