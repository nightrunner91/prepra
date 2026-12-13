import { useEffect, useRef, useState, type FormEvent } from "react";
import { authClient } from "../../lib/auth-client";
import { cacheAuthUser } from "../../lib/auth-cache";
import { signInErrorMessage } from "../../lib/auth-errors";
import { normalizeEmail, validateEmail, validatePassword } from "../../lib/auth-validation";
import { withBase } from "../../lib/urls";
import { AuthField } from "./AuthField";
import { GoogleButton } from "./GoogleButton";

interface LoginFormProps {
  next: string;
  googleEnabled: boolean;
  initialError?: string | null;
}

interface FieldErrors {
  email?: string;
  password?: string;
}

function initialMessage(error: string | null | undefined): string | null {
  if (!error) return null;
  if (error === "oauth") {
    return "Вход через Google отменён или временно недоступен. Попробуйте ещё раз или войдите по паролю.";
  }
  return "Не удалось войти. Попробуйте ещё раз.";
}

export function LoginForm({
  next,
  googleEnabled,
  initialError,
}: LoginFormProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(
    initialMessage(initialError),
  );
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
    const emailError = validateEmail(email);
    const passwordError = validatePassword(password);
    if (emailError) nextErrors.email = emailError;
    if (passwordError) nextErrors.password = passwordError;
    return nextErrors;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submittingRef.current) return;

    setFormError(null);
    const nextErrors = validateAll();
    setErrors(nextErrors);

    if (nextErrors.email || nextErrors.password) {
      document
        .getElementById(nextErrors.email ? "login-email" : "login-password")
        ?.focus();
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    const { data, error: authError } = await authClient.signIn.email({
      email: normalizeEmail(email),
      password,
      callbackURL: next,
      rememberMe: true,
    });

    if (authError) {
      showFormError(signInErrorMessage(authError));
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
            id="login-email"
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
            id="login-password"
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
            autoComplete="current-password"
            error={errors.password}
            required
          />
        </fieldset>

        <button
          type="submit"
          className="btn btn-primary btn-lg mt-6 w-full"
          disabled={submitting}
        >
          {submitting ? "Входим…" : "Войти"}
        </button>
      </form>
    </div>
  );
}
