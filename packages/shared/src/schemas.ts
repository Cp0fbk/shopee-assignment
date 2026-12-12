import { z } from 'zod';
import { STAGES } from './stages.js';

export const MAX_TRANSITION_NOTE_LENGTH = 500;

export const stageSchema = z.enum(STAGES);

export const loginRequestSchema = z.object({
  username: z
    .string({ required_error: 'Username is required' })
    .trim()
    .min(1, 'Username is required')
    .max(64, 'Username is too long'),
});

export const updateVendorStageRequestSchema = z.object({
  newStage: stageSchema,
  expectedVersion: z
    .number({ required_error: 'expectedVersion is required' })
    .int('expectedVersion must be an integer')
    .positive('expectedVersion must be a positive integer'),
  note: z
    .string()
    .trim()
    .max(MAX_TRANSITION_NOTE_LENGTH, `Note cannot exceed ${MAX_TRANSITION_NOTE_LENGTH} characters`)
    .nullish()
    .transform((value) => (value && value.length > 0 ? value : undefined)),
});

export type LoginRequest = z.infer<typeof loginRequestSchema>;
export type UpdateVendorStageRequest = z.infer<typeof updateVendorStageRequestSchema>;
