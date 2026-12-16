import { z } from "zod";

const MAX_KEY_LENGTH = 512;
const MAX_ENTRIES = 2000;

const answerStatusSchema = z.enum(["good", "unsure", "failed"]);

const answersSchema = z
  .record(z.string(), answerStatusSchema)
  .refine((value) => Object.keys(value).length <= 500, {
    message: "too-many-answers",
  });

const keyed = <T extends z.ZodTypeAny>(value: T) =>
  z
    .record(z.string().min(1).max(MAX_KEY_LENGTH), value)
    .refine((record) => Object.keys(record).length <= MAX_ENTRIES, {
      message: "too-many-entries",
    });

export const interviewConfigSchema = z.object({
  presetId: z.string().nullable(),
  sections: z.array(z.string().max(128)).max(100),
  stacks: z.array(z.string().max(128)).max(100).optional(),
  count: z.number().int().min(0).max(500),
  mainSection: z.string().max(128).nullable().optional(),
});

export const interviewQuestionSchema = z.object({
  id: z.string().max(256),
  section: z.string().max(128),
  sectionLabel: z.string().max(256),
  articleSlug: z.string().max(256),
  articleTitle: z.string().max(512),
  url: z.string().max(1024),
  order: z.number().int(),
  stacks: z.array(z.string().max(128)).max(50),
  question: z.string().max(4000),
  answer: z.string().max(20000).nullable(),
});

const countsSchema = z.object({
  good: z.number().int().min(0),
  unsure: z.number().int().min(0),
  failed: z.number().int().min(0),
});

export const interviewSessionSchema = z.object({
  version: z.literal(1),
  config: interviewConfigSchema,
  questions: z.array(interviewQuestionSchema).max(200),
  answers: answersSchema,
  currentIndex: z.number().int().min(0).max(200),
  startedAt: z.number().int().min(0),
});

export const interviewHistorySchema = z.object({
  version: z.literal(1),
  config: interviewConfigSchema,
  counts: countsSchema,
  perSection: keyed(countsSchema),
  startedAt: z.number().int().min(0),
  completedAt: z.number().int().min(0),
  durationSec: z.number().int().min(0),
});

export const quizProgressSchema = z.object({
  answers: answersSchema,
  updatedAt: z.number().int().min(0),
});

export const practiceTaskProgressSchema = z.object({
  status: z.enum(["solved", "failed"]),
  attempts: z.number().int().min(0).max(1_000_000),
  lastAt: z.number().int().min(0),
});

export const progressSnapshotSchema = z.object({
  reads: z.array(z.string().min(1).max(MAX_KEY_LENGTH)).max(MAX_ENTRIES),
  quizzes: keyed(quizProgressSchema),
  practice: keyed(practiceTaskProgressSchema),
  interview: z.object({
    active: interviewSessionSchema.nullable(),
    history: z.array(interviewHistorySchema).max(100),
  }),
});

export const importBodySchema = z.object({
  local: progressSnapshotSchema,
});

export const readBodySchema = z.object({
  articleId: z.string().min(1).max(MAX_KEY_LENGTH),
  isRead: z.boolean(),
});

export const quizBodySchema = z.object({
  articleId: z.string().min(1).max(MAX_KEY_LENGTH),
  answers: answersSchema,
  updatedAt: z.number().int().min(0),
});

export const practiceBodySchema = z.object({
  taskId: z.string().min(1).max(MAX_KEY_LENGTH),
  status: z.enum(["solved", "failed"]),
  attempts: z.number().int().min(0).max(1_000_000),
  lastAt: z.number().int().min(0),
});

export const interviewBodySchema = z.object({
  active: interviewSessionSchema.nullable(),
});

export const interviewCompleteBodySchema = z.object({
  entry: interviewHistorySchema,
});

export const practiceDeleteBodySchema = z.object({
  taskId: z.string().min(1).max(MAX_KEY_LENGTH).optional(),
  all: z.boolean().optional(),
});
