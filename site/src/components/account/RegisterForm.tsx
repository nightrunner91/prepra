import { useEffect, useRef, useState, type FormEvent } from "react";
import { authClient } from "../../lib/auth-client";
import { cacheAuthUser } from "../../lib/auth-cache";
import { signUpErrorMessage } from "../../lib/auth-errors";
import {
  PASSWORD_MIN,
  normalizeEmail,
  validateEmail,
  validateName,
  validatePassword,
  validatePasswordConfirm,
} from "../../lib/auth-validation";
import { withBase } from "../../lib/urls";
import { AuthField } from "./AuthField";
import { GoogleButton } from "./GoogleButton";

interface RegisterFormProps {
  next: string;
  googleEnabled: boolean;
}

interface FieldErrors {
  name?: string;
  email?: string;
  password?: string;
  confirm?: string;
}

const FIELD_ORDER = [
  "register-name",
  "register-email",
  "register-password",
  "register-confirm",
] as const;

export function RegisterForm({ next, googleEnabled }: RegisterFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [errorSeq, setErrorSeq] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const summaryRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (errorSeq > 0) summaryRef.current?.focus();
  }, [errorSeq]);

  const showFormError = (message: string) => {
    setFormError(message);
    setErrorSeq((seq) => seq + 1);
  };

  const validateAll = (): FieldErrors => {
    const nextErrors: FieldErrors = {};
    const nameError = validateName(name);
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    const confirmError = validatePasswordConfirm(password, confirm);

    if (nameError) nextErrors.name = nameError;
    if (emailError) nextErrors.email = emailError;
    if (passwordError) nextErrors.password = passwordError;
    if (confirmError) nextErrors.confirm = confirmError;
    return nextErrors;
  };

  const focusFirstInvalid = (nextErrors: FieldErrors) => {
    const field = FIELD_ORDER.find(
      (id) => nextErrors[id.replace("register-", "") as keyof FieldErrors],
    );
    if (field) document.getElementById(field)?.focus();
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;

    setFormError(null);
    const nextErrors = validateAll();
    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      focusFirstInvalid(nextErrors);
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    const { data, error: authError } = await authClient.signUp.email({
      name: name.trim(),
      email: normalizeEmail(email),
      password,
      callbackURL: next,
    });

    if (authError) {
      showFormError(signUpErrorMessage(authError));
      submittingRef.current = false;
      setSubmitting(false);
      return;
    }

    if (data?.user) cacheAuthUser(data.user);
    window.location.assign(withBase(next));
  };

  return (
    <div>
      {googleEnabled && (
        <>
          <GoogleButton next={next} />

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="eyebrow text-text-tertiary">или по email</span>
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      <form onSubmit={submit} method="post" noValidate aria-busy={submitting}>
        {formError && (
          <p
            ref={summaryRef}
            className="auth-error mb-4"
            role="alert"
            tabIndex={-1}
          >
            {formError}
          </p>
        )}

        <fieldset disabled={submitting} className="space-y-4">
          <AuthField
            id="register-name"
            label="Имя"
            name="name"
            value={name}
            onChange={(value) => {
              setName(value);
              if (errors.name) {
                setErrors((current) => ({ ...current, name: undefined }));
              }
            }}
            onBlur={() => {
              setErrors((current) => ({
                ...current,
                name: validateName(name) ?? undefined,
              }));
            }}
            autoComplete="name"
            error={errors.name}
            maxLength={80}
            required
          />

          <AuthField
            id="register-email"
            label="Email"
            type="email"
            name="email"
            value={email}
            onChange={(value) => {
              setEmail(value);
              if (errors.email) {
                setErrors((current) => ({ ...current, email: undefined }));
              }
            }}
            onBlur={() => {
              setErrors((current) => ({
                ...current,
                email: validateEmail(email) ?? undefined,
              }));
            }}
            autoComplete="email"
            inputMode="email"
            error={errors.email}
            required
          />

          <AuthField
            id="register-password"
            label="Пароль"
            type="password"
            name="password"
            value={password}
            onChange={(value) => {
              setPassword(value);
              if (errors.password) {
                setErrors((current) => ({ ...current, password: undefined }));
              }
            }}
            onBlur={() => {
              setErrors((current) => ({
                ...current,
                password: validatePassword(password) ?? undefined,
              }));
            }}
            autoComplete="new-password"
            hint={`Минимум ${PASSWORD_MIN} символов.`}
            error={errors.password}
            minLength={PASSWORD_MIN}
            required
          />

          <AuthField
            id="register-confirm"
            label="Пароль ещё раз"
            type="password"
            name="confirm"
            value={confirm}
            onChange={(value) => {
              setConfirm(value);
              if (errors.confirm) {
                setErrors((current) => ({ ...current, confirm: undefined }));
              }
            }}
            onBlur={() => {
              setErrors((current) => ({
                ...current,
                confirm: validatePasswordConfirm(password, confirm) ?? undefined,
              }));
            }}
            autoComplete="new-password"
            error={errors.confirm}
            required
          />
        </fieldset>

        <button
          type="submit"
          className="btn btn-primary btn-lg mt-6 w-full"
          disabled={submitting}
        >
          {submitting ? "Создаём аккаунт…" : "Создать аккаунт"}
        </button>
      </form>
    </div>
  );
}
