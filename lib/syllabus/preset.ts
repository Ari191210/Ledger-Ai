import { CBSE_PCM, type ClassLevel, type PcmSubject } from "./cbse-pcm";

/**
 * Which ready-made chapter list fits a student, from the answers they already
 * gave at setup. The point is the first session: until a student has a
 * syllabus, the coverage pillar (25% of the score) is stuck at zero, and on
 * 13 Dec 2026 only 1 of 29 accounts had ever typed one in by hand.
 *
 * Only CBSE PCM exists so far. Everyone else gets null and keeps adding
 * topics in the Syllabus tool, exactly as before.
 */

export type PresetProfile = {
  grade?: string | null;
  board?: string | null;
  stream?: string | null;
  target_exam?: string | null;
};

export type PresetTopic = { subject: PcmSubject; topic: string; position: number };

export type SyllabusPreset = {
  /** e.g. "CBSE Class 12 PCM" or "CBSE Class 11 + 12 PCM". */
  label: string;
  classes: ClassLevel[];
  topics: PresetTopic[];
};

const SUBJECT_ORDER: PcmSubject[] = ["Physics", "Chemistry", "Maths"];

/** Entrance exams that test both years. Boards test only the year you sit. */
const BOTH_YEARS_EXAMS = new Set(["jee", "bitsat"]);

function classesFor(p: PresetProfile): ClassLevel[] | null {
  if (p.grade === "11") return [11];
  if (p.grade === "dropper") return [11, 12];
  if (p.grade === "12") return BOTH_YEARS_EXAMS.has(p.target_exam ?? "") ? [11, 12] : [12];
  return null;
}

export function presetFor(p: PresetProfile | null | undefined): SyllabusPreset | null {
  if (!p || p.board !== "cbse" || p.stream !== "pcm") return null;
  const classes = classesFor(p);
  if (!classes) return null;

  // Both years carry a "Relations and Functions" and a "Probability" in Maths,
  // and a topic is unique per student and subject. With two years in one list
  // every chapter names its year, so the two never collide and the student can
  // tell which book it is.
  const tag = classes.length > 1;
  const topics: PresetTopic[] = [];
  for (const subject of SUBJECT_ORDER) {
    let position = 0;
    for (const c of classes) {
      for (const chapter of CBSE_PCM[c][subject]) {
        topics.push({ subject, topic: tag ? `${chapter} (${c === 11 ? "XI" : "XII"})` : chapter, position: position++ });
      }
    }
  }

  const label = `CBSE Class ${classes.join(" + ")} PCM`;
  return { label, classes, topics };
}

/** The key a form uses for one chapter. Subject and topic, since topic alone repeats across subjects (Thermodynamics). */
export const topicKey = (t: { subject: string; topic: string }) => `${t.subject}::${t.topic}`;
