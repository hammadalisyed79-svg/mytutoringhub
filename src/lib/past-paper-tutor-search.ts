/**
 * Past Papers → Find a tutor. Capability filters (board / level / syllabus code)
 * must land on Teaching Profile search, not a keyword bag.
 */

import { CAMBRIDGE_SYLLABUS_MAP } from "./past-papers/constants";

export type PastPaperTutorSearchInput = {
  subject: string;
  board?: string | null;
  level?: string | null;
  syllabusCode?: string | null;
  country?: string | null;
  location?: string | null;
};

/** Keep exact syllabus identity for tutor filters, not as the subject label. */
export function resolvePastPaperTutorIntent(
  filters: { subject?: string; q?: string; board?: string; qualification?: string; code?: string },
): PastPaperTutorSearchInput | null {
  const subject = filters.subject?.trim();
  const board = filters.board?.trim();
  const level = filters.qualification?.trim();
  const code = filters.code?.trim();
  const match = code && /^\d{4}$/.test(code) && (!board || /^Cambridge\b/i.test(board))
    ? CAMBRIDGE_SYLLABUS_MAP[code]
    : undefined;

  if (match && (!subject || subject.toLowerCase() === match.subject.toLowerCase()) &&
      (!level || level.toLowerCase() === match.level.toLowerCase())) {
    return { subject: match.subject, board: "Cambridge", level: match.level, syllabusCode: code };
  }

  const label = subject || filters.q?.trim();
  if (!label || /^\d+$/.test(label)) return null;
  return { subject: label, board, level };
}

export function pastPaperTutorSearchParams(input: PastPaperTutorSearchInput): URLSearchParams {
  const search = new URLSearchParams();
  const subject = (input.subject || "").trim();
  if (subject) search.set("subject", subject);
  const board = (input.board || "").trim();
  if (board) search.set("board", board);
  const level = (input.level || "").trim();
  if (level) search.set("level", level);
  const syllabusCode = (input.syllabusCode || "").trim();
  if (syllabusCode) search.set("syllabusCode", syllabusCode);
  const country = (input.country || "").trim();
  if (country) search.set("country", country);
  const location = (input.location || "").trim();
  if (location) search.set("location", location);
  return search;
}

export function pastPaperTutorSearchHref(input: PastPaperTutorSearchInput): string {
  const qs = pastPaperTutorSearchParams(input).toString();
  return qs ? `/search?${qs}` : "/search";
}
