import { describe, expect, it } from 'vitest';
import { firebaseFieldError } from './field-errors';

describe('firebaseFieldError', () => {
  it('puts a duplicate email under the email field', () => {
    expect(firebaseFieldError({ code: 'auth/email-already-in-use' })).toEqual({
      field: 'email',
      message: 'Email ini sudah terdaftar. Masuk dengan email ini, atau pakai email lain.',
    });
  });

  it('puts an invalid email under the email field', () => {
    expect(firebaseFieldError({ code: 'auth/invalid-email' })?.field).toBe('email');
  });

  it('puts a weak password under the password field', () => {
    expect(firebaseFieldError({ code: 'auth/weak-password' })?.field).toBe('password');
  });

  it('leaves form-level failures to the banner', () => {
    expect(firebaseFieldError({ code: 'auth/network-request-failed' })).toBeNull();
    expect(firebaseFieldError({ code: 'auth/invalid-credential' })).toBeNull();
    expect(firebaseFieldError(new Error('boom'))).toBeNull();
    expect(firebaseFieldError(null)).toBeNull();
  });
});
