import { z } from 'zod';

export const DEFAULT_ACADEMIC_POLICY = {
  feeClearanceRule: 'FULL' as const,
  feeMinimumPercent: 50,
  feeMinimumAmount: 0,
  minCredits: 15,
  maxCredits: 24,
  allowOverloadWaiver: true,
  carryoverPolicy: 'PRIORITIZE' as const,
  continuousAssessmentPercent: 30,
  gradeScale: [
    { grade: 'A', minimumScore: 80, gradePoint: 4 },
    { grade: 'B', minimumScore: 70, gradePoint: 3 },
    { grade: 'C', minimumScore: 60, gradePoint: 2 },
    { grade: 'D', minimumScore: 50, gradePoint: 1 },
    { grade: 'F', minimumScore: 0, gradePoint: 0 },
  ],
  requireHodApproval: true,
  requireSenateApproval: true,
  registrationOpensAt: null as string | null,
  registrationClosesAt: null as string | null,
  addDropOpensAt: null as string | null,
  addDropClosesAt: null as string | null,
};

const gradeScaleSchema = z.array(z.object({
  grade: z.string().trim().min(1).max(3),
  minimumScore: z.number().min(0).max(100),
  gradePoint: z.number().min(0).max(5),
})).min(2).max(12).refine(
  (scale) => new Set(scale.map((item) => item.grade)).size === scale.length,
  'Grade labels must be unique.',
).refine(
  (scale) => scale.some((item) => item.minimumScore === 0),
  'The grade scale must include a 0% lower bound.',
).refine(
  (scale) => scale.every((item, index) => index === 0 || scale[index - 1].minimumScore > item.minimumScore),
  'Grade thresholds must be in strictly descending order.',
);

const optionalDate = z.string().datetime({ offset: true }).nullable();

export const academicPolicySchema = z.object({
  feeClearanceRule: z.enum(['DISABLED', 'FULL', 'MINIMUM_PERCENTAGE', 'MINIMUM_AMOUNT']),
  feeMinimumPercent: z.number().min(0).max(100),
  feeMinimumAmount: z.number().min(0).max(1_000_000_000),
  minCredits: z.number().int().min(0).max(60),
  maxCredits: z.number().int().min(1).max(60),
  allowOverloadWaiver: z.boolean(),
  carryoverPolicy: z.enum(['DISABLED', 'PRIORITIZE', 'AUTO_REGISTER']),
  continuousAssessmentPercent: z.union([z.literal(30), z.literal(40)]),
  gradeScale: gradeScaleSchema,
  requireHodApproval: z.boolean(),
  requireSenateApproval: z.boolean(),
  registrationOpensAt: optionalDate,
  registrationClosesAt: optionalDate,
  addDropOpensAt: optionalDate,
  addDropClosesAt: optionalDate,
}).refine((policy) => policy.minCredits <= policy.maxCredits, {
  message: 'Minimum credits cannot exceed maximum credits.',
  path: ['minCredits'],
}).refine(
  (policy) => Boolean(policy.registrationOpensAt) === Boolean(policy.registrationClosesAt),
  { message: 'Set both registration dates or leave both unset.', path: ['registrationClosesAt'] },
).refine(
  (policy) => Boolean(policy.addDropOpensAt) === Boolean(policy.addDropClosesAt),
  { message: 'Set both add/drop dates or leave both unset.', path: ['addDropClosesAt'] },
}).refine(
  (policy) => !policy.registrationOpensAt || !policy.registrationClosesAt
    || policy.registrationOpensAt < policy.registrationClosesAt,
  { message: 'Registration close must be after registration open.', path: ['registrationClosesAt'] },
).refine(
  (policy) => !policy.addDropOpensAt || !policy.addDropClosesAt
    || policy.addDropOpensAt < policy.addDropClosesAt,
  { message: 'Add/drop close must be after add/drop open.', path: ['addDropClosesAt'] },
);

export type AcademicPolicy = z.infer<typeof academicPolicySchema>;

export function getAcademicPolicy(policy?: Partial<AcademicPolicy>): AcademicPolicy {
  return academicPolicySchema.parse({ ...DEFAULT_ACADEMIC_POLICY, ...policy });
}

export function gradeForScore(policy: AcademicPolicy, score: number): { grade: string; gradePoint: number } {
  const band = policy.gradeScale.find((item) => score >= item.minimumScore);
  if (!band) {
    throw new Error(`No grade band configured for score ${score}.`);
  }
  return { grade: band.grade, gradePoint: band.gradePoint };
}
