import { z } from 'zod';

/** A signed-in user may keep at most this many plans in their account. */
export const MAX_PLANS_PER_USER = 50;

/** Serialised plan size cap. Firestore documents top out at 1 MiB; real plans are a few KB. */
export const MAX_PLAN_BYTES = 200_000;

export const planIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'Plan id must be 1-64 letters, digits, "_" or "-"');

/**
 * Only the fields the server relies on are checked: the rest of the plan
 * (sales, costs, funding, seed, ...) is owned by the web client's own
 * validation on read, and passes through untouched so that adding a field
 * to the web `Plan` type needs no API change.
 *
 * `updatedAt` is epoch milliseconds, set by the client when the user edits.
 * Merging is "newest wins" on this value.
 */
export const planSchema = z
  .object({
    id: planIdSchema,
    name: z.string().trim().min(1).max(120),
    updatedAt: z.number().int().min(0).max(8_640_000_000_000_000),
  })
  .passthrough()
  .refine((plan) => JSON.stringify(plan).length <= MAX_PLAN_BYTES, 'Plan is too large');

export type PlanPayload = z.infer<typeof planSchema>;
