import {z} from 'zod';

export const updateNotificationSettingsSchema = z
  .object({
    emailApplicationUpdates: z.boolean().optional(),
    inAppApplicationUpdates: z.boolean().optional(),
    inAppMessages: z.boolean().optional(),
    eventReminders: z.boolean().optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one notification setting to update.',
  });

export const updatePrivacySettingsSchema = z.object({
  profileVisibility: z.enum(['everyone', 'coordinators', 'applicants_only']),
});

export const updatePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required.'),
    newPassword: z
      .string()
      .min(8, 'New password must be at least 8 characters.')
      .max(128, 'New password must be 128 characters or fewer.'),
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    message: 'New password must be different from your current password.',
    path: ['newPassword'],
  });

export const deleteAccountSchema = z.object({
  password: z.string().min(1, 'Password is required to delete your account.'),
});
