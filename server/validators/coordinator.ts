import mongoose from 'mongoose';
import {z} from 'zod';

const EVENT_STATUSES = ['draft', 'published', 'closed'] as const;
const CREATE_EVENT_STATUSES = ['draft', 'published'] as const;
const APPLICATION_STATUSES = ['Reviewing', 'Shortlisted', 'Accepted', 'Rejected'] as const;
const APPLICANT_SORTS = ['match', 'newest', 'oldest', 'name', 'status'] as const;

const COVER_IMAGE_MAX_BYTES = 300 * 1024;
const ORG_LOGO_MAX_BYTES = 200 * 1024;
const RASTER_DATA_URL_REGEX = /^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/]+={0,2}$/;

function isSafeHttpUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

function isSafeLocalAssetPath(value: string): boolean {
  return value.startsWith('/assets/') && !value.includes('..') && !value.includes('\\');
}

function buildImageFieldSchema(maxBytes: number, allowLocalAsset: boolean, label: string) {
  const maxKb = Math.round(maxBytes / 1024);
  return z
    .string()
    .trim()
    .optional()
    .default('')
    .superRefine((val, ctx) => {
      if (!val) return;
      if (val.startsWith('data:')) {
        if (!RASTER_DATA_URL_REGEX.test(val)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${label} must be a PNG, JPEG, WebP, or GIF image data URL.`,
          });
          return;
        }
        if (Buffer.byteLength(val, 'utf8') > maxBytes) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${label} data URL must be under ${maxKb} KB.`,
          });
        }
        return;
      }
      if (allowLocalAsset && isSafeLocalAssetPath(val)) {
        if (val.length > 500) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${label} path is too long.`,
          });
        }
        return;
      }
      if (isSafeHttpUrl(val)) {
        if (val.length > 500) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `${label} URL is too long.`,
          });
        }
        return;
      }
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: allowLocalAsset
          ? `${label} must be a valid /assets/ path, http(s) URL, or image data URL under ${maxKb} KB.`
          : `${label} must be a valid http(s) URL or image data URL under ${maxKb} KB.`,
      });
    });
}

const optionalDateSchema = z.preprocess(
  (val) => {
    if (val === undefined || val === null || val === '') return undefined;
    return val;
  },
  z
    .union([z.string().trim(), z.date()])
    .transform((val, ctx) => {
      const parsed = val instanceof Date ? val : new Date(val);
      if (Number.isNaN(parsed.getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Please provide a valid date.',
        });
        return z.NEVER;
      }
      return parsed;
    })
    .optional(),
);

const requiredDateSchema = z
  .union([z.string().trim().min(1, 'Event date is required.'), z.date()])
  .transform((val, ctx) => {
    const parsed = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(parsed.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Please provide a valid event date.',
      });
      return z.NEVER;
    }
    return parsed;
  });

const eventRoleInputSchema = z.object({
  name: z.string().trim().min(1, 'Role name is required.').max(100),
  count: z.coerce.number().int().min(1, 'Role count must be at least 1.').max(5000).default(1),
  responsibilities: z.string().trim().max(600).optional().default(''),
});

const scheduleItemInputSchema = z.object({
  time: z.string().trim().min(1, 'Schedule time is required.').max(40),
  activity: z.string().trim().min(1, 'Schedule activity is required.').max(200),
});

export const objectIdParamSchema = z.object({
  id: z
    .string()
    .trim()
    .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid identifier.'),
});

const eventBaseFieldsSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, 'Event title must be at least 2 characters.')
    .max(160, 'Event title must be 160 characters or fewer.'),
  category: z
    .string()
    .trim()
    .min(2, 'Category is required.')
    .max(60, 'Category must be 60 characters or fewer.'),
  description: z
    .string()
    .trim()
    .min(10, 'Description must be at least 10 characters.')
    .max(4000, 'Description must be 4000 characters or fewer.'),
  coverImage: buildImageFieldSchema(COVER_IMAGE_MAX_BYTES, true, 'Cover image'),
  date: requiredDateSchema,
  startTime: z.string().trim().min(1, 'Start time is required.').max(20),
  endTime: z.string().trim().min(1, 'End time is required.').max(20),
  location: z.string().trim().max(200).optional().default(''),
  latitude: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : val),
    z.coerce.number().min(-90, 'Latitude must be between -90 and 90.').max(90, 'Latitude must be between -90 and 90.').optional(),
  ),
  longitude: z.preprocess(
    (val) => (val === '' || val === null || val === undefined ? undefined : val),
    z.coerce.number().min(-180, 'Longitude must be between -180 and 180.').max(180, 'Longitude must be between -180 and 180.').optional(),
  ),
  isOnline: z.boolean().optional().default(false),
  onlineLink: z
    .string()
    .trim()
    .max(500)
    .optional()
    .default('')
    .refine((val) => !val || isSafeHttpUrl(val), 'Online link must be a valid http(s) URL.'),
  volunteersNeeded: z.coerce
    .number()
    .int('Volunteers needed must be a whole number.')
    .min(1, 'At least 1 volunteer is required.')
    .max(5000, 'Volunteers needed cannot exceed 5000.'),
  roles: z.array(eventRoleInputSchema).max(30).optional().default([]),
  skills: z.array(z.string().trim().min(1).max(60)).max(30).optional().default([]),
  requirements: z.string().trim().max(1500).optional().default(''),
  responsibilities: z.array(z.string().trim().min(1).max(300)).max(40).optional().default([]),
  schedule: z.array(scheduleItemInputSchema).max(40).optional().default([]),
  deadline: optionalDateSchema,
  perks: z.string().trim().max(1000).optional().default(''),
  whatToBring: z.string().trim().max(1000).optional().default(''),
  applicantQuestion: z.string().trim().max(500).optional().default(''),
});

function refineEventLocation<T extends z.ZodTypeAny>(schema: T) {
  return schema.superRefine((data, ctx) => {
    const ev = data as {isOnline?: boolean; location?: string; onlineLink?: string};
    if (ev.isOnline) {
      if (!ev.onlineLink) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['onlineLink'],
          message: 'An online link is required for online events.',
        });
      }
    } else if (!ev.location) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['location'],
        message: 'Location is required for in-person events.',
      });
    }
  });
}

export const createCoordinatorEventSchema = refineEventLocation(
  eventBaseFieldsSchema.extend({
    status: z
      .enum(CREATE_EVENT_STATUSES, {
        message: 'Status on create must be draft or published.',
      })
      .optional()
      .default('draft'),
  }),
);

export const updateCoordinatorEventSchema = refineEventLocation(
  eventBaseFieldsSchema.extend({
    status: z
      .enum(EVENT_STATUSES, {
        message: 'Status must be draft, published, or closed.',
      })
      .optional(),
  }),
);

export const updateEventStatusSchema = z.object({
  status: z.enum(EVENT_STATUSES, {
    message: 'Status must be draft, published, or closed.',
  }),
});

export const coordinatorEventsQuerySchema = z.object({
  status: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z
      .enum(EVENT_STATUSES, {
        message: 'Status must be draft, published, or closed.',
      })
      .optional(),
  ),
  q: z.string().trim().max(120).optional().default(''),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const eventApplicantsQuerySchema = z.object({
  status: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z
      .enum(APPLICATION_STATUSES, {
        message: 'Status must be Reviewing, Shortlisted, Accepted, or Rejected.',
      })
      .optional(),
  ),
  q: z.string().trim().max(120).optional().default(''),
  sort: z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? undefined : val),
    z.enum(APPLICANT_SORTS).optional().default('match'),
  ),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(200).default(100),
});

export const updateApplicationStatusSchema = z.object({
  status: z.enum(APPLICATION_STATUSES, {
    message: 'Status must be Reviewing, Shortlisted, Accepted, or Rejected.',
  }),
  message: z
    .string()
    .trim()
    .max(1000, 'Message must be 1000 characters or fewer.')
    .optional()
    .default(''),
});

export const updateApplicationNotesSchema = z.object({
  notes: z.string().trim().max(2000, 'Notes must be 2000 characters or fewer.'),
});

export const bulkUpdateApplicationStatusSchema = z.object({
  ids: z
    .array(
      z
        .string()
        .trim()
        .refine((val) => mongoose.Types.ObjectId.isValid(val), 'Invalid application ID.'),
    )
    .min(1, 'Provide at least one application ID.')
    .max(100, 'Cannot update more than 100 applications at once.')
    .transform((arr) => Array.from(new Set(arr))),
  status: z.enum(APPLICATION_STATUSES, {
    message: 'Status must be Reviewing, Shortlisted, Accepted, or Rejected.',
  }),
});

export const updateOrganisationSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Organisation name must be at least 2 characters.')
    .max(140, 'Organisation name must be 140 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(1500, 'Description must be 1500 characters or fewer.')
    .optional()
    .default(''),
  website: z
    .string()
    .trim()
    .max(300, 'Website URL must be 300 characters or fewer.')
    .optional()
    .default('')
    .refine((val) => !val || isSafeHttpUrl(val), 'Website must be a valid http(s) URL.'),
  logo: buildImageFieldSchema(ORG_LOGO_MAX_BYTES, false, 'Organisation logo'),
});
