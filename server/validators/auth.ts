import {z} from 'zod';

export const registerSchema = z.object({
  name: z
    .string({message: 'Name is required.'})
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(100, 'Name cannot exceed 100 characters.'),
  email: z
    .string({message: 'Email is required.'})
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.')
    .max(160, 'Email cannot exceed 160 characters.'),
  password: z
    .string({message: 'Password is required.'})
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password cannot exceed 128 characters.'),
  role: z.enum(['volunteer', 'coordinator'], {
    message: 'Please choose either volunteer or coordinator.',
  }),
  organisationName: z
    .string()
    .trim()
    .max(140, 'Organisation name cannot exceed 140 characters.')
    .optional(),
});

export const loginSchema = z.object({
  email: z
    .string({message: 'Email is required.'})
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.')
    .max(160, 'Email cannot exceed 160 characters.'),
  password: z
    .string({message: 'Password is required.'})
    .min(1, 'Password is required.')
    .max(128, 'Password cannot exceed 128 characters.'),
});

export const updateMeSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Name must be at least 2 characters.')
      .max(100, 'Name cannot exceed 100 characters.')
      .optional(),
    organisationName: z
      .string()
      .trim()
      .max(140, 'Organisation name cannot exceed 140 characters.')
      .optional(),
  })
  .strict();

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type UpdateMeInput = z.infer<typeof updateMeSchema>;
