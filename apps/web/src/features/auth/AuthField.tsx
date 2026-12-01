import { useId, useState } from 'react';

interface AuthFieldProps {
  label: string;
  type: 'email' | 'password' | 'text';
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** The rule the field enforces, said before it is broken rather than after. */
  hint?: string;
  /** Lets password managers and Android autofill recognise the field. */
  name?: string;
  autoComplete?: string;
  autoFocus?: boolean;
  disabled?: boolean;
}

function EyeIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d="M1.8 10S4.9 4.8 10 4.8 18.2 10 18.2 10 15.1 15.2 10 15.2 1.8 10 1.8 10Z" />
      <circle cx="10" cy="10" r="2.6" />
    </svg>
  );
}

function EyeOffIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <path d="M7.4 5.4A8.3 8.3 0 0 1 10 4.8c5.1 0 8.2 5.2 8.2 5.2a15 15 0 0 1-2.5 3.1" />
      <path d="M12.9 12.9a3 3 0 0 1-4.2-4.2" />
      <path d="M4.6 6.6A14.6 14.6 0 0 0 1.8 10s3.1 5.2 8.2 5.2c.9 0 1.7-.2 2.5-.4" />
      <path d="m3.4 3.4 13.2 13.2" />
    </svg>
  );
}

/** Marks an error by shape as well as colour, so it reads without the red. */
function AlertIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 6.2v4.6M10 13.7h.01" />
    </svg>
  );
}

/**
 * One labelled input in the Studio Sheet, shared by both doors.
 *
 * The password rule is stated as a hint rather than only as an error: the signup
 * form's floor is stricter than Firebase's own, and a visitor should meet it
 * before being told off for missing it. The reveal control exists for the same
 * reason — eight characters with a letter and a digit is a real thing to type on
 * a phone keyboard.
 */
export function AuthField({ label, type, value, onChange, error, hint, name, autoComplete, autoFocus, disabled }: AuthFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const invalid = error !== undefined;
  const isPassword = type === 'password';
  const [revealed, setRevealed] = useState(false);
  const described = [invalid ? errorId : null, hint !== undefined ? hintId : null].filter(
    (token): token is string => token !== null,
  );

  return (
    <div className="lokavest-auth-field">
      <label className="lokavest-auth-field-label" htmlFor={id}>
        {label}
      </label>

      <div className="lokavest-auth-input-row" data-invalid={invalid}>
        <input
          id={id}
          name={name}
          type={isPassword && revealed ? 'text' : type}
          className="lokavest-auth-input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          autoComplete={autoComplete}
          autoFocus={autoFocus}
          disabled={disabled}
          autoCapitalize="none"
          autoCorrect="off"
          inputMode={type === 'email' ? 'email' : undefined}
          spellCheck={false}
          aria-invalid={invalid}
          aria-describedby={described.length > 0 ? described.join(' ') : undefined}
        />
        {isPassword && (
          <button
            type="button"
            className="lokavest-auth-reveal"
            onClick={() => setRevealed((shown) => !shown)}
            disabled={disabled}
            aria-pressed={revealed}
            aria-label={revealed ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
          >
            {revealed ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        )}
      </div>

      {invalid && (
        <p className="lokavest-auth-field-error" id={errorId} role="alert">
          <AlertIcon />
          <span>{error}</span>
        </p>
      )}
      {hint !== undefined && (
        <p className="lokavest-auth-field-hint" id={hintId}>
          {hint}
        </p>
      )}
    </div>
  );
}
