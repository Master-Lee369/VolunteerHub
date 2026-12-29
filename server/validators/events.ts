import mongoose from 'mongoose';
import {z} from 'zod';

const DATE_ONLY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function parseDateBound(raw: string, endOfDay: boolean): Date | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (DATE_ONLY_REGEX.test(trimmed)) {
    const parsed = new Date(
      endOfDay ? `${trimmed}T23:59:59.999Z` : `${trimmed}T00:00:00.000Z`,
    );
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

export const eventIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid event ID.'),
});

export const listEventsQuerySchema = z
  .object({
    q: z.string().trim().max(120, 'Search query must be 120 characters or fewer.').optional(),
    category: z.string().trim().max(60, 'Category must be 60 characters or fewer.').optional(),
    skills: z.string().trim().max(500, 'Skills filter is too long.').optional(),
    location: z.string().trim().max(100, 'Location must be 100 characters or fewer.').optional(),
    dateFrom: z.string().trim().optional(),
    dateTo: z.string().trim().optional(),
    sort: z.enum(['date', 'newest', 'spots']).optional().default('date'),
    page: z.coerce
      .number()
      .int('Page must be a whole number.')
      .min(1, 'Page must be at least 1.')
      .max(1000, 'Page is out of range.')
      .optional()
      .default(1),
    limit: z.coerce
      .number()
      .int('Limit must be a whole number.')
      .min(1, 'Limit must be at least 1.')
      .max(50, 'Limit cannot exceed 50.')
      .optional()
      .default(12),
  })
  .superRefine((data, ctx) => {
    let fromDate: Date | null = null;
    let toDate: Date | null = null;

    if (data.dateFrom) {
      fromDate = parseDateBound(data.dateFrom, false);
      if (!fromDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dateFrom'],
          message: 'dateFrom must be a valid ISO date (e.g. 2026-12-30).',
        });
      }
    }

    if (data.dateTo) {
      toDate = parseDateBound(data.dateTo, true);
      if (!toDate) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['dateTo'],
          message: 'dateTo must be a valid ISO date (e.g. 2027-01-31).',
        });
      }
    }

    if (fromDate && toDate && toDate.getTime() < fromDate.getTime()) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dateTo'],
        message: 'dateTo must be on or after dateFrom.',
      });
    }
  })
  .transform((data) => {
    const parsedSkills = data.skills
      ? Array.from(
          new Set(
            data.skills
              .split(',')
              .map((s) => s.trim())
              .filter(Boolean)
              .slice(0, 20),
          ),
        )
      : [];

    return {
      q: data.q || undefined,
      category: data.category || undefined,
      skills: parsedSkills,
      location: data.location || undefined,
      dateFrom: data.dateFrom ? parseDateBound(data.dateFrom, false) ?? undefined : undefined,
      dateTo: data.dateTo ? parseDateBound(data.dateTo, true) ?? undefined : undefined,
      sort: data.sort,
      page: data.page,
      limit: data.limit,
    };
  });

export const recommendedQuerySchema = z.object({
  limit: z.coerce
    .number()
    .int('Limit must be a whole number.')
    .min(1, 'Limit must be at least 1.')
    .max(50, 'Limit cannot exceed 50.')
    .optional()
    .default(12),
});

export const savedQuerySchema = z.object({
  page: z.coerce
    .number()
    .int('Page must be a whole number.')
    .min(1, 'Page must be at least 1.')
    .max(1000, 'Page is out of range.')
    .optional()
    .default(1),
  limit: z.coerce
    .number()
    .int('Limit must be a whole number.')
    .min(1, 'Limit must be at least 1.')
    .max(50, 'Limit cannot exceed 50.')
    .optional()
    .default(20),
});
