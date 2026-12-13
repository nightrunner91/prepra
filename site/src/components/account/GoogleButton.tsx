import { GoogleLogo } from "@phosphor-icons/react";
import { useState } from "react";
import { authClient } from "../../lib/auth-client";

interface GoogleButtonProps {
  next: string;
}

export function GoogleButton({ next }: GoogleButtonProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = async () => {
    if (loading) return;
    setLoading(true);
    setError(null);

    const { error: authError } = await authClient.signIn.social({
      provider: "google",
      callbackURL: next,
      errorCallbackURL: "/login?error=oauth",
    });

    if (authError) {
      setError("Не удалось открыть вход через Google. Попробуйте ещё раз.");
      setLoading(false);
    }
  };

  return (
    <div>
      <button
        type="button"
        className="btn btn-secondary btn-lg w-full"
        disabled={loading}
        aria-busy={loading}
        onClick={signIn}
      >
        <GoogleLogo size={18} weight="bold" />
        {loading ? "Открываем Google…" : "Продолжить с Google"}
      </button>
      {error && (
        <p className="auth-error mt-3" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
