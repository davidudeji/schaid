export interface GradeComponentInput {
  id: string;
  name: string;
  maxScore: number;
  weightPercent: number;
}

export interface GradeScoreInput {
  componentId: string;
  marker: 'NUMERIC' | 'ABSENT' | 'EXCUSED';
  numericScore: number | null;
}

export type AbsentPolicy = 'UNRESOLVED' | 'ZERO' | 'EXCLUDE';

export function roundHalfUp1Decimal(value: number): number {
  return Math.floor(value * 10 + 0.5 + 1e-9) / 10;
}

export function validateComponentWeights(components: GradeComponentInput[]): { valid: boolean; total: number } {
  const total = Math.round(components.reduce((sum, item) => sum + item.weightPercent, 0) * 100) / 100;
  return { valid: Math.abs(total - 100) < 0.001, total };
}

export function validateScoreRange(score: number, maxScore: number): boolean {
  return Number.isFinite(score) && score >= 0 && score <= maxScore;
}

export function computeFinalGrade(
  components: GradeComponentInput[],
  scores: GradeScoreInput[],
  absentPolicy: AbsentPolicy = 'UNRESOLVED',
): { ok: true; finalScore: number; letterGrade: string } | { ok: false; reason: string } {
  const weightCheck = validateComponentWeights(components);
  if (!weightCheck.valid) {
    return {
      ok: false,
      reason: `Assessment component weights total ${weightCheck.total}; required total is 100.`,
    };
  }

  let earnedWeight = 0;
  let activeWeight = 0;

  for (const component of components) {
    const score = scores.find((entry) => entry.componentId === component.id);
    if (!score) {
      return { ok: false, reason: `Missing score for component "${component.name}".` };
    }
    if (score.marker === 'ABSENT') {
      if (absentPolicy === 'UNRESOLVED') {
        return {
          ok: false,
          reason: 'Finalization blocked: student has an Absent marker and institution absent policy (D-11) is unresolved.',
        };
      }
      if (absentPolicy === 'ZERO') {
        activeWeight += component.weightPercent;
      }
      continue;
    }
    if (score.marker === 'EXCUSED') {
      continue;
    }
    if (score.numericScore === null || !validateScoreRange(score.numericScore, component.maxScore)) {
      return {
        ok: false,
        reason: `Score for "${component.name}" must be between 0 and ${component.maxScore}.`,
      };
    }
    earnedWeight += (score.numericScore / component.maxScore) * component.weightPercent;
    activeWeight += component.weightPercent;
  }

  const normalized = activeWeight > 0 && activeWeight < 100
    ? (earnedWeight / activeWeight) * 100
    : earnedWeight;

  const finalScore = roundHalfUp1Decimal(normalized);
  const letterGrade =
    finalScore >= 80 ? 'A' :
    finalScore >= 70 ? 'B' :
    finalScore >= 60 ? 'C' :
    finalScore >= 50 ? 'D' : 'F';

  return { ok: true, finalScore, letterGrade };
}

export function computeClassStatistics(entries: Array<{ marker: 'NUMERIC' | 'ABSENT' | 'EXCUSED'; numericScore: number | null }>) {
  const numeric = entries
    .filter((entry) => entry.marker === 'NUMERIC' && entry.numericScore !== null)
    .map((entry) => entry.numericScore as number)
    .sort((a, b) => a - b);

  const scoredCount = numeric.length;
  const totalCount = entries.length;
  if (scoredCount === 0) {
    return {
      totalCount,
      scoredCount: 0,
      mean: null,
      median: null,
      min: null,
      max: null,
      note: `Statistics cover 0 scored students out of ${totalCount}.`,
    };
  }

  const sum = numeric.reduce((acc, value) => acc + value, 0);
  const mean = roundHalfUp1Decimal(sum / scoredCount);
  const mid = Math.floor(scoredCount / 2);
  const median = scoredCount % 2 === 0
    ? roundHalfUp1Decimal((numeric[mid - 1] + numeric[mid]) / 2)
    : roundHalfUp1Decimal(numeric[mid]);

  return {
    totalCount,
    scoredCount,
    mean,
    median,
    min: numeric[0],
    max: numeric[scoredCount - 1],
    note: `Statistics use the ${scoredCount} scored students (excluding ${totalCount - scoredCount} absent/excused).`,
  };
}

export function timeIntervalsOverlap(startA: string, endA: string, startB: string, endB: string): boolean {
  // Touching endpoints (e.g. 10:00-12:00 and 12:00-14:00) do not overlap (AC-CAL-002).
  return startA < endB && startB < endA;
}

export interface TimetableSlotCandidate {
  id?: string;
  classId: string;
  lecturerId: string;
  room: string;
  dayOfWeek: number;
  startTimeLocal: string;
  endTimeLocal: string;
}

export interface TimetableConflict {
  severity: 'HARD' | 'SOFT';
  reason: string;
  conflictingSlotId: string;
}

export function detectTimetableConflicts(
  candidate: TimetableSlotCandidate,
  existingSlots: Array<TimetableSlotCandidate & { id: string }>,
  sharedStudentClassIds: Set<string> = new Set(),
): TimetableConflict[] {
  const conflicts: TimetableConflict[] = [];
  for (const slot of existingSlots) {
    if (candidate.id && slot.id === candidate.id) continue;
    if (slot.dayOfWeek !== candidate.dayOfWeek) continue;
    if (!timeIntervalsOverlap(candidate.startTimeLocal, candidate.endTimeLocal, slot.startTimeLocal, slot.endTimeLocal)) {
      continue;
    }
    if (slot.lecturerId === candidate.lecturerId) {
      conflicts.push({
        severity: 'HARD',
        reason: `Lecturer is already scheduled ${slot.startTimeLocal}-${slot.endTimeLocal}.`,
        conflictingSlotId: slot.id,
      });
    }
    if (slot.room.toLowerCase() === candidate.room.toLowerCase()) {
      conflicts.push({
        severity: 'HARD',
        reason: `Room ${slot.room} is already booked ${slot.startTimeLocal}-${slot.endTimeLocal}.`,
        conflictingSlotId: slot.id,
      });
    }
    if (slot.classId === candidate.classId) {
      conflicts.push({
        severity: 'HARD',
        reason: `Class already has a slot at ${slot.startTimeLocal}-${slot.endTimeLocal}.`,
        conflictingSlotId: slot.id,
      });
    } else if (sharedStudentClassIds.has(slot.classId)) {
      conflicts.push({
        severity: 'SOFT',
        reason: `Enrolled students have an overlapping class at ${slot.startTimeLocal}-${slot.endTimeLocal}.`,
        conflictingSlotId: slot.id,
      });
    }
  }
  return conflicts;
}

export type CitationStyle = 'APA' | 'MLA' | 'Chicago' | 'Harvard' | 'IEEE';

export interface ReferenceRecord {
  id: string;
  refType: 'journal_article' | 'book' | 'chapter' | 'conference_paper' | 'thesis' | 'website' | 'report';
  title: string;
  authors: string[];
  year?: number | null;
  containerTitle?: string | null;
  publisher?: string | null;
  volume?: string | null;
  issue?: string | null;
  pages?: string | null;
  doi?: string | null;
  url?: string | null;
  verificationState: 'UNCONFIRMED' | 'CONFIRMED' | 'IMPORTED';
}

export function getMissingCitationFields(ref: ReferenceRecord): string[] {
  const missing: string[] = [];
  if (!ref.title?.trim()) missing.push('title');
  if (!ref.authors || ref.authors.length === 0 || ref.authors.every((a) => !a.trim())) missing.push('authors');
  if (!ref.year) missing.push('year');
  if ((ref.refType === 'journal_article' || ref.refType === 'conference_paper') && !ref.containerTitle?.trim()) {
    missing.push('containerTitle');
  }
  if (ref.refType === 'book' && !ref.publisher?.trim()) {
    missing.push('publisher');
  }
  if (ref.refType === 'website' && !ref.url?.trim()) {
    missing.push('url');
  }
  return missing;
}

export function formatCitation(
  ref: ReferenceRecord,
  style: CitationStyle,
  indexNumber = 1,
): { ok: true; text: string; unverified: boolean } | { ok: false; missingFields: string[] } {
  const missingFields = getMissingCitationFields(ref);
  if (missingFields.length > 0) {
    return { ok: false, missingFields };
  }

  const authors = ref.authors.map((a) => a.trim()).filter(Boolean).join(', ');
  const year = String(ref.year);
  const title = ref.title.trim();
  const container = ref.containerTitle?.trim();
  const publisher = ref.publisher?.trim();
  const volIssue = ref.volume
    ? ref.issue
      ? `${ref.volume}(${ref.issue})`
      : ref.volume
    : '';
  const pages = ref.pages?.trim();
  const doiPart = ref.doi?.trim() ? ` https://doi.org/${ref.doi.trim()}` : '';
  const urlPart = !doiPart && ref.url?.trim() ? ` ${ref.url.trim()}` : '';

  let text = '';
  switch (style) {
    case 'APA':
      text = `${authors} (${year}). ${title}.${container ? ` ${container}` : ''}${volIssue ? `, ${volIssue}` : ''}${pages ? `, ${pages}` : ''}.${publisher ? ` ${publisher}.` : ''}${doiPart}${urlPart}`;
      break;
    case 'MLA':
      text = `${authors}. "${title}."${container ? ` ${container},` : ''}${volIssue ? ` vol. ${volIssue},` : ''} ${year}${pages ? `, pp. ${pages}` : ''}.${publisher ? ` ${publisher}.` : ''}${doiPart}${urlPart}`;
      break;
    case 'Chicago':
      text = `${authors}. ${year}. "${title}."${container ? ` ${container}` : ''}${volIssue ? ` ${volIssue}` : ''}${pages ? `: ${pages}` : ''}.${publisher ? ` ${publisher}.` : ''}${doiPart}${urlPart}`;
      break;
    case 'Harvard':
      text = `${authors} (${year}) '${title}',${container ? ` ${container},` : ''}${volIssue ? ` ${volIssue},` : ''}${pages ? ` pp. ${pages}.` : '.'}${publisher ? ` ${publisher}.` : ''}${doiPart}${urlPart}`;
      break;
    case 'IEEE':
      text = `[${indexNumber}] ${authors}, "${title},"${container ? ` ${container},` : ''}${volIssue ? ` vol. ${volIssue},` : ''}${pages ? ` pp. ${pages},` : ''} ${year}.${doiPart}${urlPart}`;
      break;
  }

  return {
    ok: true,
    text: text.replace(/\s+/g, ' ').trim(),
    unverified: ref.verificationState === 'UNCONFIRMED',
  };
}

export function formatBibliography(
  refs: ReferenceRecord[],
  style: CitationStyle,
): { ok: true; entries: Array<{ id: string; text: string; unverified: boolean }> } | { ok: false; errors: Array<{ id: string; title: string; missingFields: string[] }> } {
  const errors: Array<{ id: string; title: string; missingFields: string[] }> = [];
  for (const ref of refs) {
    const missing = getMissingCitationFields(ref);
    if (missing.length > 0) {
      errors.push({ id: ref.id, title: ref.title || '(Untitled)', missingFields: missing });
    }
  }
  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const ordered = style === 'IEEE'
    ? [...refs]
    : [...refs].sort((a, b) => (a.authors[0] ?? a.title).localeCompare(b.authors[0] ?? b.title));

  const entries = ordered.map((ref, idx) => {
    const formatted = formatCitation(ref, style, idx + 1);
    if (!formatted.ok) {
      throw new Error('Unexpected missing fields after validation');
    }
    return { id: ref.id, text: formatted.text, unverified: formatted.unverified };
  });

  return { ok: true, entries };
}
