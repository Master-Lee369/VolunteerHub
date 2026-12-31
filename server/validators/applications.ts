import mongoose from 'mongoose';
import {z} from 'zod';

const APPLICATION_STATUSES = ['Reviewing', 'Shortlisted', 'Accepted', 'Rejected'] as const;

export const applyToEventBodySchema = z.object({
  message: z
    .string()
    .trim()
    .max(500, 'Application message must be 500 characters or fewer.')
    .optional()
    .default(''),
});

export const applicationIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid application ID.'),
});

export const myApplicationsQuerySchema = z.object({
  status: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z
      .enum(APPLICATION_STATUSES, {
        message: 'Status must be Reviewing, Shortlisted, Accepted, or Rejected.',
      })
      .optional(),
  ),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});
