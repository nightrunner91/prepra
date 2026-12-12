import { useState } from "react";
import { authClient } from "../../lib/auth-client";
import { cacheAuthUser } from "../../lib/auth-cache";
import { signInErrorMessage } from "../../lib/auth-errors";
import { withBase } from "../../lib/urls";
import { GoogleButton } from "./GoogleButton";

interface LoginFormProps {
  next: string;
  googleEnabled: boolean;
  initialError?: string | null;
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
  const [error, setError] = useState<string | null>(initialMessage(initialError));
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const { data, error: authError } = await authClient.signIn.email({
      email,
      password,
      callbackURL: next,
      rememberMe: true,
    });

    if (authError) {
      setError(signInErrorMessage(authError));
      setSubmitting(false);
      return;
    }

    if (data?.user) cacheAuthUser(data.user);
    window.location.href = withBase(next);
  };

  return (
    <div className="auth-panel">
      {googleEnabled && (
        <>
          <GoogleButton next={next} />

          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-border" />
            <span className="eyebrow text-text-tertiary">или</span>
            <span className="h-px flex-1 bg-border" />
          </div>
        </>
      )}

      <form onSubmit={submit} noValidate>
        <div className="space-y-4">
          <div>
            <label htmlFor="login-email" className="auth-label">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              name="email"
              className="field"
              autoComplete="email"
              inputMode="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div>
            <label htmlFor="login-password" className="auth-label">
              Пароль
            </label>
            <input
              id="login-password"
              type="password"
              name="password"
              className="field"
              autoComplete="current-password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
        </div>

        {error && (
          <p className="auth-error mt-4" role="alert" aria-live="polite">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="btn btn-primary btn-lg mt-6 w-full"
          disabled={submitting}
        >
          {submitting ? "Входим…" : "Войти"}
        </button>
      </form>

      <p className="mt-6 text-center font-mono text-xs text-text-secondary">
        Нет аккаунта?{" "}
        <a
          href={withBase(`/register?next=${encodeURIComponent(next)}`)}
          className="auth-link"
        >
          Зарегистрироваться
        </a>
      </p>
    </div>
  );
}
