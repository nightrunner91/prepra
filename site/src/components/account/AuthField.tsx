import { Eye, EyeSlash } from "@phosphor-icons/react";
import { useState, type KeyboardEvent } from "react";

type FieldType = "text" | "email" | "password";
type InputMode = "text" | "email" | "tel" | "url" | "search" | "numeric";

interface AuthFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  type?: FieldType;
  name?: string;
  autoComplete?: string;
  inputMode?: InputMode;
  hint?: string;
  error?: string | null;
  autoFocus?: boolean;
  minLength?: number;
  maxLength?: number;
  disabled?: boolean;
  required?: boolean;
}

export function AuthField({
  id,
  label,
  value,
  onChange,
  onBlur,
  type = "text",
  name,
  autoComplete,
  inputMode,
  hint,
  error,
  autoFocus,
  minLength,
  maxLength,
  disabled,
  required,
}: AuthFieldProps) {
  const [revealed, setRevealed] = useState(false);
  const [capsOn, setCapsOn] = useState(false);

  const isPassword = type === "password";
  const inputType = isPassword && revealed ? "text" : type;

  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;

  const updateCapsLock = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!isPassword) return;
    try {
      setCapsOn(event.getModifierState("CapsLock"));
    } catch {
      setCapsOn(false);
    }
  };

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="auth-label">
        {label}
      </label>

      <div className="relative">
        <input
          id={id}
          name={name}
          type={inputType}
          className={
            isPassword ? "auth-input auth-input-password" : "auth-input"
          }
          autoComplete={autoComplete}
          inputMode={inputMode}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={() => {
            setCapsOn(false);
            onBlur?.();
          }}
          onKeyDown={updateCapsLock}
          onKeyUp={updateCapsLock}
          autoFocus={autoFocus}
          minLength={minLength}
          maxLength={maxLength}
          disabled={disabled}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
        />

        {isPassword && (
          <button
            type="button"
            className="auth-input-toggle"
            aria-label={revealed ? "Скрыть пароль" : "Показать пароль"}
            aria-pressed={revealed}
            disabled={disabled}
            onClick={() => setRevealed((current) => !current)}
          >
            {revealed ? (
              <EyeSlash size={18} weight="bold" />
            ) : (
              <Eye size={18} weight="bold" />
            )}
          </button>
        )}
      </div>

      {hint && (
        <p id={hintId} className="auth-help">
          {hint}
        </p>
      )}

      {error && (
        <p id={errorId} className="auth-field-error">
          {error}
        </p>
      )}

      {isPassword && capsOn && (
        <p className="auth-help">Caps Lock включён.</p>
      )}
    </div>
  );
}
