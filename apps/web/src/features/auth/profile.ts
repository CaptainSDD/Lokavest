import { ApiError, fetchProfile, registerProfile } from '../../lib/api';
import { currentIdToken, type User } from '../../lib/auth';

/** Do not re-register an existing profile: that would reset saved settings. */
export async function ensureAccountProfile(user: User, username?: string): Promise<void> {
  const token = await currentIdToken(user);
  const { profile } = await fetchProfile(token);
  if (profile !== null) return;

  if (username !== undefined) {
    await registerProfile(token, username);
    return;
  }

  // Google users need no extra username form. Reserve a stable internal handle.
  const base = `u${user.uid.replace(/[^a-zA-Z0-9]/g, '').slice(0, 15)}`;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await registerProfile(token, `${base}${attempt === 0 ? '' : `_${attempt}`}`);
      return;
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== 'USERNAME_TAKEN' || attempt === 2) throw error;
    }
  }
}
