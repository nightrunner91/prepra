import { useState } from "react";
import { authClient } from "../../lib/auth-client";
import { cacheAuthUser } from "../../lib/auth-cache";
import { signUpErrorMessage } from "../../lib/auth-errors";
import { withBase } from "../../lib/urls";
import { GoogleButton } from "./GoogleButton";

interface RegisterFormProps {
  next: string;
  googleEnabled: boolean;
}

export function RegisterForm({ next, googleEnabled }: RegisterFormProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (password.length < 10) {
      setError("Пароль должен быть не короче 10 символов.");
      return;
    }
    if (password !== confirm) {
      setError("Пароли не совпадают.");
      return;
    }

    setSubmitting(true);

    const { data, error: authError } = await authClient.signUp.email({
      name: name.trim() || email.split("@")[0],
      email,
      password,
      callbackURL: next,
    });

    if (authError) {
      setError(signUpErrorMessage(authError));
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
            <label htmlFor="register-name" className="auth-label">
              Имя
            </label>
            <input
              id="register-name"
              type="text"
              name="name"
              className="field"
              autoComplete="name"
              required
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>

          <div>
            <label htmlFor="register-email" className="auth-label">
              Email
            </label>
            <input
              id="register-email"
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
            <label htmlFor="register-password" className="auth-label">
              Пароль
            </label>
            <input
              id="register-password"
              type="password"
              name="password"
              className="field"
              autoComplete="new-password"
              minLength={10}
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              aria-describedby="register-password-hint"
            />
            <p
              id="register-password-hint"
              className="mt-1.5 font-mono text-xs text-text-tertiary"
            >
              Минимум 10 символов.
            </p>
          </div>

          <div>
            <label htmlFor="register-confirm" className="auth-label">
              Пароль ещё раз
            </label>
            <input
              id="register-confirm"
              type="password"
              name="confirm"
              className="field"
              autoComplete="new-password"
              required
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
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
          {submitting ? "Создаём аккаунт…" : "Создать аккаунт"}
        </button>
      </form>

      <p className="mt-6 text-center font-mono text-xs text-text-secondary">
        Уже есть аккаунт?{" "}
        <a
          href={withBase(`/login?next=${encodeURIComponent(next)}`)}
          className="auth-link"
        >
          Войти
        </a>
      </p>
    </div>
  );
}
