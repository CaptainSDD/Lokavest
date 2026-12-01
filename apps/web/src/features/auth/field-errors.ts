import { firebaseAuthErrorMessage } from '../../lib/copy';

export type AuthFieldName = 'email' | 'username' | 'password';

/**
 * Firebase failures that belong to one input rather than to the whole form.
 * Showing them under the field (with the input kept intact) is faster to fix than
 * a banner above the form, which the visitor has to connect back to a field.
 * Everything else stays a form-level message.
 */
export function firebaseFieldError(error: unknown): { field: AuthFieldName; message: string } | null {
  const code = typeof error === 'object' && error !== null && 'code' in error ? String(error.code) : '';
  switch (code) {
    case 'auth/email-already-in-use':
    case 'auth/invalid-email':
      return { field: 'email', message: firebaseAuthErrorMessage(error) };
    case 'auth/weak-password':
      return { field: 'password', message: firebaseAuthErrorMessage(error) };
    default:
      return null;
  }
}
