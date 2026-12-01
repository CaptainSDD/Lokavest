import { useId, useState, type ReactNode } from 'react';

interface AuthFieldProps {
  label: string;
  type: 'email' | 'password' | 'text';
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** The rule the field enforces, said before it is broken rather than after. */
  hint?: string;
  /** Live rule checklist shown in place of a hint (signup password). */
  rules?: { label: string; met: boolean }[];
  /** Lets the page check a filled field when the visitor leaves it. */
  onBlur?: () => void;
  /** A small link set at the end of the label row, e.g. "Lupa kata sandi?". */
  labelAside?: ReactNode;
  /** A recovery link shown right under this field's error. */
  action?: ReactNode;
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

function RuleIcon({ met }: { met: boolean }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      {met ? <path d="m3.5 8.3 2.9 2.9 6.1-6.4" /> : <circle cx="8" cy="8" r="5.25" />}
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
export function AuthField({ label, type, value, onChange, error, hint, rules, onBlur, labelAside, action, name, autoComplete, autoFocus, disabled }: AuthFieldProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const invalid = error !== undefined;
  const isPassword = type === 'password';
  const [revealed, setRevealed] = useState(false);
  const hasHint = hint !== undefined || rules !== undefined;
  const described = [invalid ? errorId : null, hasHint ? hintId : null].filter(
    (token): token is string => token !== null,
  );

  return (
    <div className="lokavest-auth-field">
      <div className="lokavest-auth-label-row">
        <label className="lokavest-auth-field-label" htmlFor={id}>
          {label}
        </label>
        {labelAside}
      </div>

      <div className="lokavest-auth-input-row" data-invalid={invalid}>
        <input
          id={id}
          name={name}
          type={isPassword && revealed ? 'text' : type}
          className="lokavest-auth-input"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={onBlur}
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

      {/* No role="alert" here: a failed submit moves focus to the first invalid field,
          which reads this message through aria-describedby, and the form announces one
          summary. Per-field alerts would fire several announcements at once. */}
      {invalid && (
        <p className="lokavest-auth-field-error" id={errorId}>
          <AlertIcon />
          <span>{error}</span>
        </p>
      )}
      {invalid && action}
      {rules !== undefined && (
        <ul className="lokavest-auth-rules" id={hintId}>
          {rules.map((rule) => (
            <li key={rule.label} data-met={rule.met} data-missed={invalid && value !== '' && !rule.met}>
              <RuleIcon met={rule.met} />
              <span>{rule.label}</span>
              <span className="lokavest-auth-sr">{rule.met ? ', terpenuhi' : ', belum'}</span>
            </li>
          ))}
        </ul>
      )}
      {/* Always mounted so screen readers pick it up; the text changes only when a rule flips. */}
      {rules !== undefined && (
        <p className="lokavest-auth-sr" aria-live="polite">
          {value === '' ? '' : `${rules.filter((rule) => rule.met).length} dari ${rules.length} syarat kata sandi terpenuhi`}
        </p>
      )}
      {rules === undefined && hint !== undefined && (
        <p className="lokavest-auth-field-hint" id={hintId}>
          {hint}
        </p>
      )}
    </div>
  );
}
