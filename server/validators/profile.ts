import {z} from 'zod';
import {
  AVAILABILITY_OPTIONS,
  INTEREST_OPTIONS,
  SKILL_OPTIONS,
} from '../constants/metaOptions.ts';

export const MAX_AVATAR_BYTES = 200 * 1024; // 200 KB

const AVATAR_DATA_URL_REGEX = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/;

function isValidAvatarDataUrl(value: string): {ok: boolean; message?: string} {
  if (value === '') return {ok: true};

  const match = value.match(AVATAR_DATA_URL_REGEX);
  if (!match) {
    return {
      ok: false,
      message: 'Avatar must be a JPEG, PNG, or WebP base64 image.',
    };
  }

  const base64Payload = match[2];
  const decodedBytes = Buffer.from(base64Payload, 'base64').byteLength;
  if (decodedBytes > MAX_AVATAR_BYTES || value.length > 280000) {
    return {
      ok: false,
      message: 'Avatar image must be 200 KB or smaller.',
    };
  }

  return {ok: true};
}

function dedupe<T>(items: T[]): T[] {
  return Array.from(new Set(items));
}

export const experienceItemSchema = z.object({
  organisation: z
    .string()
    .trim()
    .min(1, 'Organisation name is required for each experience entry.')
    .max(120, 'Organisation name must be 120 characters or fewer.'),
  role: z
    .string()
    .trim()
    .min(1, 'Role is required for each experience entry.')
    .max(100, 'Role must be 100 characters or fewer.'),
  year: z
    .string()
    .trim()
    .min(1, 'Year or period is required for each experience entry.')
    .max(60, 'Year or period must be 60 characters or fewer.'),
  description: z
    .string()
    .trim()
    .max(500, 'Experience description must be 500 characters or fewer.')
    .optional()
    .default(''),
});

export const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Full name must be at least 2 characters.')
      .max(100, 'Full name must be 100 characters or fewer.')
      .optional(),
    bio: z
      .string()
      .trim()
      .max(1000, 'Bio must be 1000 characters or fewer.')
      .optional(),
    city: z
      .string()
      .trim()
      .max(80, 'City must be 80 characters or fewer.')
      .optional(),
    phone: z
      .string()
      .trim()
      .max(30, 'Phone number must be 30 characters or fewer.')
      .refine(
        (val) => val === '' || /^[0-9+\-()\s]{6,30}$/.test(val),
        'Please enter a valid phone number.',
      )
      .optional(),
    avatar: z
      .string()
      .trim()
      .superRefine((val, ctx) => {
        const check = isValidAvatarDataUrl(val);
        if (!check.ok) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: check.message || 'Invalid avatar image.',
          });
        }
      })
      .optional(),
    skills: z
      .array(z.enum(SKILL_OPTIONS))
      .max(SKILL_OPTIONS.length)
      .transform(dedupe)
      .optional(),
    interests: z
      .array(z.enum(INTEREST_OPTIONS))
      .max(INTEREST_OPTIONS.length)
      .transform(dedupe)
      .optional(),
    availability: z
      .array(z.enum(AVAILABILITY_OPTIONS))
      .max(AVAILABILITY_OPTIONS.length)
      .transform(dedupe)
      .optional(),
    experience: z
      .array(experienceItemSchema)
      .max(20, 'You can add up to 20 experience entries.')
      .optional(),
  })
  .strict();

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
