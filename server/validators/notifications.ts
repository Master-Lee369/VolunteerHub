import {z} from 'zod';
import mongoose from 'mongoose';

export const notificationIdParamSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid notification ID.',
  }),
});

export const notificationsQuerySchema = z.object({
  filter: z.enum(['all', 'unread', 'applications', 'events']).default('all'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});
