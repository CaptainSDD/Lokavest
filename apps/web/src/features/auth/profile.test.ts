import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '../../lib/auth';

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), register: vi.fn(), token: vi.fn() }));
vi.mock('../../lib/api', () => ({
  fetchProfile: mocks.fetch,
  registerProfile: mocks.register,
  ApiError: class extends Error { constructor(public status: number, public code: string, message: string) { super(message); } },
}));
vi.mock('../../lib/auth', () => ({ currentIdToken: mocks.token }));
import { ApiError } from '../../lib/api';
import { ensureAccountProfile } from './profile';

const user = { uid: 'Google-user-1234567890', email: 'person@gmail.com' } as User;

describe('profile completion after provider authentication', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.token.mockResolvedValue('identity-token');
    mocks.fetch.mockResolvedValue({ profile: null });
    mocks.register.mockResolvedValue({ username: 'created' });
  });

  it('leaves an existing profile and its settings untouched', async () => {
    mocks.fetch.mockResolvedValue({ profile: { username: 'existing', weights: { demandFit: 40 } } });
    await ensureAccountProfile(user);
    expect(mocks.register).not.toHaveBeenCalled();
  });

  it('uses the requested username for a new email account', async () => {
    await ensureAccountProfile(user, 'pemilik_usaha');
    expect(mocks.register).toHaveBeenCalledWith('identity-token', 'pemilik_usaha');
  });

  it('gives Google accounts a valid handle without requiring a password form', async () => {
    await ensureAccountProfile(user);
    const [, handle] = mocks.register.mock.calls[0]!;
    expect(handle).toMatch(/^[a-zA-Z][a-zA-Z0-9_]{2,19}$/);
  });

  it('retries a generated handle conflict with a different handle', async () => {
    mocks.register.mockRejectedValueOnce(new ApiError(409, 'USERNAME_TAKEN', 'taken')).mockResolvedValueOnce({});
    await ensureAccountProfile(user);
    expect(mocks.register).toHaveBeenCalledTimes(2);
    expect(mocks.register.mock.calls[1]![1]).not.toBe(mocks.register.mock.calls[0]![1]);
  });

  it('does not retry network failures as if they were username conflicts', async () => {
    mocks.register.mockRejectedValue(new ApiError(503, 'REQUEST_FAILED', 'offline'));
    await expect(ensureAccountProfile(user)).rejects.toMatchObject({ code: 'REQUEST_FAILED' });
    expect(mocks.register).toHaveBeenCalledTimes(1);
  });

  it('stops before any write when the existing profile cannot be read', async () => {
    mocks.fetch.mockRejectedValue(new Error('offline'));
    await expect(ensureAccountProfile(user)).rejects.toThrow('offline');
    expect(mocks.register).not.toHaveBeenCalled();
  });
});
