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
