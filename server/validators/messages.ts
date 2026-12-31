import {z} from 'zod';
import mongoose from 'mongoose';

export const messageApplicationIdParamSchema = z.object({
  id: z.string().refine((val) => mongoose.Types.ObjectId.isValid(val), {
    message: 'Invalid application ID.',
  }),
});

export const createMessageSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, 'Message cannot be empty.')
    .max(1000, 'Message must be 1000 characters or fewer.'),
});

export const messagesInboxQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
});

export const messageThreadQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(200).default(150),
});
