import { describe, expect, it } from 'vitest';
import { fieldErrors, loginSchema, passwordRules, signupSchema, usernameSchema } from './schemas';

describe('signupSchema', () => {
  it('accepts a valid signup', () => {
    const result = signupSchema.safeParse({ email: 'budi@example.com', password: 'sandi1234' });
    expect(result.success).toBe(true);
  });

  it('rejects a malformed email', () => {
    const result = signupSchema.safeParse({ email: 'not-an-email', password: 'sandi1234' });
    expect(result.success).toBe(false);
  });

  it('does not ask for a username', () => {
    expect(signupSchema.safeParse({ email: 'budi@example.com', password: 'sandi1234' }).success).toBe(true);
  });

  it('rejects a password without a number', () => {
    const result = signupSchema.safeParse({ email: 'budi@example.com', password: 'sandisaja' });
    expect(result.success).toBe(false);
  });

  it('rejects a password shorter than 8 characters', () => {
    const result = signupSchema.safeParse({ email: 'budi@example.com', password: 'a1b2' });
    expect(result.success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('accepts email and any non-empty password', () => {
    expect(loginSchema.safeParse({ email: 'budi@example.com', password: 'x' }).success).toBe(true);
  });

  it('rejects an empty password', () => {
    expect(loginSchema.safeParse({ email: 'budi@example.com', password: '' }).success).toBe(false);
  });
});

describe('fieldErrors', () => {
  it('keeps the first error per field, keyed by field name', () => {
    const result = signupSchema.safeParse({ email: '', password: 'x' });
    const errors = fieldErrors(result);
    expect(Object.keys(errors)).toEqual(['email', 'password']);
  });

  it('returns an empty object for a successful parse', () => {
    const result = signupSchema.safeParse({ email: 'budi@example.com', password: 'sandi1234' });
    expect(fieldErrors(result)).toEqual({});
  });
});

describe('validation copy', () => {
  it('says a blank username is required, not too short', () => {
    expect(usernameSchema.safeParse('').error?.issues[0]?.message).toBe('Nama pengguna wajib diisi.');
  });

  it('names every missing password rule in one message', () => {
    const errors = fieldErrors(signupSchema.safeParse({ email: 'budi@example.com', password: 'abc' }));
    expect(errors.password).toBe('Kata sandi belum lengkap: minimal 8 karakter dan ada angka.');
  });

  it('says a blank signup password is required', () => {
    const errors = fieldErrors(signupSchema.safeParse({ email: 'budi@example.com', password: '' }));
    expect(errors.password).toBe('Kata sandi wajib diisi.');
  });
});

describe('passwordRules', () => {
  it('reports each rule separately', () => {
    expect(passwordRules('abc').map((rule) => rule.met)).toEqual([false, true, false]);
    expect(passwordRules('sandi1234').every((rule) => rule.met)).toBe(true);
  });
});
