import { z } from 'zod';

// Client-side validation, so a form gives feedback before it ever reaches
// Firebase Auth or the API. Mirrors the pattern in
// apps/api/src/analysis/schemas.ts: rules live here, not scattered in JSX.

const USERNAME_PATTERN = /^[a-zA-Z][a-zA-Z0-9_]{2,19}$/;
const PASSWORD_HAS_LETTER = /[a-zA-Z]/;
const PASSWORD_HAS_NUMBER = /[0-9]/;

export const emailSchema = z.string().trim().min(1, 'Email wajib diisi.').email('Email belum lengkap. Contoh: nama@gmail.com');

/**
 * 3–20 characters, starting with a letter, letters/numbers/underscore only.
 * Firebase Auth has no concept of a username at all — this is purely ours,
 * enforced uniquely by the API against Firestore.
 */
export const usernameSchema = z
  .string()
  .trim()
  .min(1, 'Nama pengguna wajib diisi.')
  .min(3, 'Nama pengguna minimal 3 karakter.')
  .max(20, 'Nama pengguna maksimal 20 karakter.')
  .regex(USERNAME_PATTERN, 'Awali dengan huruf, lalu pakai huruf, angka, atau garis bawah saja.');

/** The three signup rules, shown as a live checklist while the visitor types. */
export function passwordRules(value: string): { label: string; short: string; met: boolean }[] {
  return [
    { label: '8 karakter atau lebih', short: 'minimal 8 karakter', met: value.length >= 8 },
    { label: 'Ada huruf', short: 'ada huruf', met: PASSWORD_HAS_LETTER.test(value) },
    { label: 'Ada angka', short: 'ada angka', met: PASSWORD_HAS_NUMBER.test(value) },
  ];
}

function joinIndonesian(items: string[]): string {
  return items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} dan ${items[items.length - 1]}`;
}

/**
 * Stricter than Firebase Auth's own bare minimum of 6 characters — a floor
 * we don't control, so we add a floor of our own on top of it. One message names
 * every missing rule, so the visitor fixes them in one pass.
 */
export const passwordSchema = z.string().superRefine((value, context) => {
  if (value === '') {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Kata sandi wajib diisi.' });
    return;
  }
  const missing = passwordRules(value).filter((rule) => !rule.met).map((rule) => rule.short);
  if (missing.length > 0) context.addIssue({ code: z.ZodIssueCode.custom, message: `Kata sandi belum lengkap: ${joinIndonesian(missing)}.` });
});

// No username at signup: the account gets a stable internal handle, the same way a
// Google signup does (see ensureAccountProfile). Nothing in the product shows it.
export const signupSchema = z.object({
  email: emailSchema,
  password: passwordSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Kata sandi wajib diisi.'),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type LoginInput = z.infer<typeof loginSchema>;

/** Field-level errors, keyed by field name, for inline display under each input. */
export type FieldErrors<T extends z.ZodTypeAny> = Partial<Record<keyof z.infer<T>, string>>;

export function fieldErrors<T extends z.ZodTypeAny>(result: z.SafeParseReturnType<unknown, z.infer<T>>): FieldErrors<T> {
  if (result.success) return {};
  const errors: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const key = issue.path[0];
    if (typeof key === 'string' && !(key in errors)) errors[key] = issue.message;
  }
  return errors as FieldErrors<T>;
}
