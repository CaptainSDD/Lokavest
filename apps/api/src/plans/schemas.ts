import { BUSINESS_TYPES, type BusinessType } from '@framing/scoring';
import { z } from 'zod';

/** A signed-in user may keep at most this many plans in their account. */
export const MAX_PLANS_PER_USER = 50;

/** Serialised plan size cap. Firestore documents top out at 1 MiB; real plans are a few KB. */
export const MAX_PLAN_BYTES = 200_000;

export const planIdSchema = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/, 'Plan id must be 1-64 letters, digits, "_" or "-"');

const businessType = z.enum(BUSINESS_TYPES as unknown as [BusinessType, ...BusinessType[]]);
const amount = z.number().int().min(0).max(1e12);
const perTransaction = z.number().int().min(0).max(1e9);
const shortText = z.string().max(10_000);
const dailyCustomers = z.number().int().min(0).max(100_000);
const openDays = z.number().int().min(1).max(31);
const seed = z.number().int().min(0).max(0xffffffff);
const horizon = z.union([z.literal(12), z.literal(18), z.literal(24)]);
function salesDefault(value: z.ZodNumber) {
  return z.object({ value, source: z.enum(['example', 'lokasi']) });
}

const sales = z.object({
  price: perTransaction.positive(),
  customersLow: dailyCustomers,
  customersHigh: dailyCustomers,
  days: openDays,
  source: z.enum(['manual', 'example', 'lokasi']),
  rampMonths: z.number().int().min(0).max(24).optional(),
  defaults: z.object({
    price: salesDefault(perTransaction.positive()),
    customersLow: salesDefault(dailyCustomers),
    customersHigh: salesDefault(dailyCustomers),
    days: salesDefault(openDays),
  }).partial().optional(),
}).refine((value) => value.customersLow <= value.customersHigh);
const costFields = {
  equipment: amount, renovation: amount, deposit: amount, hpp: perTransaction,
  rent: amount, wages: amount, utilities: amount, internet: amount, other: amount,
};
const costs = z.object({
  ...costFields,
  source: z.enum(['manual', 'example']),
  defaults: z.object(costFields).partial().optional(),
});
const funding = z.discriminatedUnion('usesLoan', [
  z.object({ usesLoan: z.literal(false), ownCapital: amount }),
  z.object({
    usesLoan: z.literal(true), ownCapital: amount, principal: amount.positive(),
    annualRate: z.number().min(0).max(100), months: z.number().int().min(1).max(360),
  }),
]);

const identity = z.object({
  id: planIdSchema,
  name: z.string().trim().min(1).max(120),
  updatedAt: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
});

const assumptions = z.object({
  name: identity.shape.name,
  category: z.string().max(120).optional(),
  location: z.string().max(300).optional(),
  coordinates: z.object({ lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180) }).optional(),
  locationConfirmed: z.boolean().optional(),
  sales: sales.optional(),
  costs: costs.optional(),
  funding: funding.optional(),
});

const snapshot = shortText.transform((text, context) => {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid assumptions snapshot' });
    return z.NEVER;
  }

  const parsed = assumptions.safeParse(value);
  if (!parsed.success) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Invalid assumptions snapshot' });
    return z.NEVER;
  }
  return JSON.stringify(parsed.data);
});

const score = z.number().min(0).max(100);
const signal = z.object({
  demandFit: score,
  saturationRatio: z.number().min(0).max(1e7),
  confidence: score,
  score,
  scoreRange: z.tuple([score, score]).refine(([low, high]) => low <= high),
  equivalentCompetitors: z.number().min(0).max(1e7),
  facilityCount: z.number().int().min(0).max(1e7),
  headline: z.string().max(2_000),
});

/** Optional draft stages and legacy cost fields remain supported. */
const { name: _name, ...assumptionFields } = assumptions.shape;
const optionalFields = {
  ...assumptionFields,
  schemaVersion: z.literal(1).optional(),
  businessType: businessType.optional(),
  status: z.enum(['draft', 'simulated']).optional(),
  step: z.number().int().min(1).max(6).optional(),
  example: z.literal(false).optional(),
  seed: seed.optional(),
  rent: z.number().min(0).max(1e12).optional(),
  operating: z.number().min(0).max(4e12).optional(),
  salesNeedsReview: z.boolean().optional(),
  signal: signal.optional(),
  review: z.object({ snapshot, reviewedAt: z.string().datetime() }).optional(),
  cashSettings: z.object({
    version: z.literal(1), modelVersion: z.string().max(24).optional(), months: horizon,
    salesChange: z.number().int().min(-50).max(50), seed, snapshot,
  }).optional(),
};

const planFields = identity.extend(optionalFields);

export const planSchema = z
  .record(z.unknown())
  .refine((plan) => Buffer.byteLength(JSON.stringify(plan)) <= MAX_PLAN_BYTES, 'Plan is too large')
  .pipe(planFields)
  .refine((plan) => plan.updatedAt <= Date.now() + 5 * 60_000, 'Plan timestamp is too far in the future')
  .refine((plan) => plan.schemaVersion === undefined || (
    plan.category !== undefined && plan.location !== undefined && plan.status !== undefined && plan.step !== undefined
  ), 'Versioned plans must include category, location, status and step');

export type PlanPayload = z.infer<typeof planSchema>;

/** Clean up earlier documents on read, retaining their valid fields if one optional stage is malformed. */
export function readPlanPayload(value: unknown): PlanPayload | null {
  const parsed = planFields.safeParse(value);
  if (parsed.success) return parsed.data;
  const required = identity.safeParse(value);
  if (!required.success) return null;

  const raw = value as Record<string, unknown>;
  const plan: PlanPayload = required.data;
  for (const [key, schema] of Object.entries(optionalFields)) {
    const field = schema.safeParse(raw[key]);
    if (field.success && field.data !== undefined) Object.assign(plan, { [key]: field.data });
  }
  return plan;
}
