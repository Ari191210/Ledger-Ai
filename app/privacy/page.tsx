import type { Metadata } from "next";
import Link from "next/link";
import { LegalPage, LegalSection } from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "What StudyLedger collects, why, and how to export or delete it.",
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    url: "/privacy",
    siteName: "StudyLedger",
    title: "Privacy Policy · StudyLedger",
    description: "What StudyLedger collects, why, and how to export or delete it.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Privacy Policy · StudyLedger",
    description: "What StudyLedger collects, why, and how to export or delete it.",
  },
};

export default function PrivacyPage() {
  return (
    <LegalPage label="legal" title="Privacy Policy" updated="13 December 2026">
      <LegalSection title="What this covers">
        <p>
          This describes what StudyLedger (studyledger.in) collects when you
          use it, why, and what you can do about it. It applies to the
          product as it exists today, not to any future feature.
        </p>
      </LegalSection>

      <LegalSection title="What we collect">
        <p>Account and profile:</p>
        <ul>
          <li>Your email address and password (password is handled entirely by our authentication provider, Supabase; we never see or store it in plain text).</li>
          <li>Your display name, grade, board, stream, and target exam, if you provide them.</li>
          <li>Your date of birth. We ask for this because India&apos;s data protection law sets different obligations for users under 18, so we need to know which accounts those are. It is not shown on your profile and is not used for anything else.</li>
        </ul>
        <p>Study data you create by using the product:</p>
        <ul>
          <li>Study sessions and streaks, mistakes you log, PYQ attempts and scores, syllabus topics and coverage, habits and habit logs, deadlines.</li>
        </ul>
        <p>Content you submit to an AI tool (Doubt Solver, Notes, Essay Grader, and the other AI-backed tools):</p>
        <ul>
          <li>The text you type into that tool, sent to Anthropic (the maker of Claude, the model we use) to generate a response. Anthropic processes this to return the result to you; see their own privacy documentation for how they handle it on their end.</li>
          <li>A short extract of the answer you were given, along with the tool, subject and topic it related to. We keep this so a later answer can check whether anything was logged against advice you were given before, instead of repeating advice that did not work for you. It is visible only to you, it is never used to train any model, and it is deleted with your account.</li>
        </ul>
        <p>Feedback you choose to send:</p>
        <ul>
          <li>The message you write in the feedback box and the page you sent it from. It is read by the person who builds StudyLedger, without your name or email beside it. You can see and delete what you sent, it is in your export, and it is deleted with your account.</li>
        </ul>
        <p>How we tell whether StudyLedger is working:</p>
        <ul>
          <li>We count, in totals and never per student, how many accounts have signed up, finished setup, logged something, reached a score, and come back on a later day. Those counts are worked out from the data listed above. Nothing extra is recorded to make them: no page views, no clicks, no time on page.</li>
        </ul>
      </LegalSection>

      <LegalSection title="What we don't collect">
        <p>
          No analytics or advertising trackers run on studyledger.in. We
          don&apos;t sell, rent, or share your data with advertisers. The only
          third party your study data reaches is Anthropic, and only the
          specific text you submit to an AI tool, only to generate that
          tool&apos;s response. Sentry, which tells us when something is
          broken, receives crash reports and never your study data; see
          &quot;Where your data lives&quot; below. If you choose to sign in with Google, Google
          confirms who you are and learns nothing about what you study; see
          &quot;Where your data lives&quot; below.
        </p>
      </LegalSection>

      <LegalSection title="Cookies and local storage">
        <p>
          A session cookie set by Supabase keeps you signed in; it&apos;s
          required for the product to work and isn&apos;t used for tracking.
          Your browser&apos;s local storage holds your theme (light/dark) and
          sound preference, on your device only, never sent to us. The full
          list is in the <Link href="/cookies">Cookie Policy</Link>.
        </p>
      </LegalSection>

      <LegalSection title="Where your data lives">
        <p>
          Account data and study data are stored in Supabase (hosted
          Postgres and authentication). The application itself runs on
          Vercel. AI tool inputs are additionally processed by Anthropic as
          described above.
        </p>
        <p>
          When something breaks, a crash report goes to Sentry, which is how we
          find out that it broke instead of waiting to be told. A report says
          what the error was and which page it happened on. It does not carry
          your study data, your IP address, or any recording of your screen, and
          we have turned off the parts of Sentry that would collect those.
        </p>
        <p>
          If you choose to sign in with Google, Google confirms your identity
          and tells us your email address and name. Nothing else passes
          between us: Google is not told what you study, and your study data
          is never sent to Google. Signing in with an email address and a
          password instead keeps Google out of it entirely.
        </p>
        <p>
          When you choose a new password, your browser checks it against
          HaveIBeenPwned&apos;s list of passwords leaked in data breaches. Your
          password never leaves your device: only the first five characters of
          a one-way hash of it are sent, which matches hundreds of different
          passwords, and the comparison happens in your browser. Our server
          repeats the same check the same way when the password is saved.
        </p>
        <p>
          If you turn on two-factor sign-in, the codes are emailed to you
          through Resend, which receives your email address and the message
          itself and nothing else. We keep only a scrambled form of each code,
          for ten minutes. A parent consent request is sent the same way:
          Resend receives the parent&apos;s address and the message, which
          shows your email with most of it hidden.
        </p>
      </LegalSection>

      <LegalSection title="Your data, your control">
        <p>
          From <Link href="/settings">Settings</Link> you can, at any time and without contacting
          anyone: download a full export of everything StudyLedger stores
          about you as JSON, or permanently delete your account, which
          deletes your profile and every table of study data tied to it. We
          don&apos;t retain a copy after deletion.
        </p>
      </LegalSection>

      <LegalSection title="Students under 18">
        <p>
          StudyLedger is built for school and exam-prep students, so most of
          the people using it are under 18. India&apos;s Digital Personal Data
          Protection Act, 2023 treats anyone under 18 as a child and sets
          stricter rules for their data. We ask for your date of birth at
          signup so we know which accounts those are.
        </p>
        <p>
          Three things we do not do, to any user, and will not start doing to
          students: we run no advertising of any kind, we run no third-party
          analytics or tracking scripts, and we do not build behavioural
          profiles for advertising or sell data to anyone. Sentry, named
          above, is error monitoring and not analytics: it is told that
          something failed, never what you were doing when it did. What StudyLedger
          records is the study activity you enter yourself, used to produce the
          score and suggestions that are the product you asked for, and shown
          only back to you.
        </p>
        <p>
          If you open an account and tell us you are under 18, we ask for a
          parent&apos;s or guardian&apos;s email and send them a link. Until
          they approve, your
          study data is not stored: the database refuses it, not just the
          website. We keep only your sign-in, your grade, board, stream, exam,
          date of birth and the parent&apos;s email you gave. A parent can
          decline, or later withdraw consent from the same link, and your
          study data is then hidden and nothing new is stored. We keep a
          record of each answer: when it was given, which version of the
          notice the parent saw, and their browser&apos;s description of
          itself. Accounts opened before this was switched on will be asked
          for a parent&apos;s consent too; we will email those students
          first. We want to be straight about the limit of this: an email
          link shows that someone with that inbox said yes, not that they are
          your parent. The 2025 Rules point to government-backed identity
          verification for that, which is not built yet; the compliance date
          they set is 14 May 2027, and we intend to have it in place before
          then.
        </p>
        <p>
          A parent or guardian can request an export or deletion on a
          student&apos;s behalf at any time using the contact below, and any
          student can do both themselves from{" "}
          <Link href="/settings">Settings</Link> without asking anyone.
        </p>
      </LegalSection>

      <LegalSection title="Changes to this policy">
        <p>
          If this changes, we&apos;ll update the date at the top of this page.
          Material changes will be called out here.
        </p>
      </LegalSection>

      <LegalSection title="Contact and grievance officer">
        <p>
          Questions about this policy, or a data request you&apos;d rather send
          directly: <Link href="/contact">contact us</Link>.
        </p>
        <p>
          Operator: Aryamman Ojha
          <br />
          Based in: New Delhi, India
          <br />
          Grievance officer (per India&apos;s IT Rules 2021): Aryamman Ojha, <a href="mailto:hello@studyledger.in">hello@studyledger.in</a>
          <br />
          Governing jurisdiction: India, courts of Delhi
        </p>
      </LegalSection>
    </LegalPage>
  );
}
