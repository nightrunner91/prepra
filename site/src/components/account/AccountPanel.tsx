import { GoogleLogo, SignOut, Trash, Warning } from "@phosphor-icons/react";
import { useState } from "react";
import { authClient } from "../../lib/auth-client";
import { clearAuthUserCache } from "../../lib/auth-cache";
import { passwordErrorMessage } from "../../lib/auth-errors";
import { clearProgressLocalStorage } from "../../lib/progress/local-keys";

interface AccountUser {
  name: string;
  email: string;
  image: string | null;
  createdAt: string;
}

interface AccountPanelProps {
  user: AccountUser;
  hasPassword: boolean;
  googleLinked: boolean;
  googleAccountId: string | null;
  googleEnabled: boolean;
}

type Notice = { kind: "ok" | "error"; text: string } | null;

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function AccountPanel({
  user,
  hasPassword: initialHasPassword,
  googleLinked: initialGoogleLinked,
  googleAccountId,
  googleEnabled,
}: AccountPanelProps) {
  const [hasPassword, setHasPassword] = useState(initialHasPassword);
  const [googleLinked, setGoogleLinked] = useState(initialGoogleLinked);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [passwordNotice, setPasswordNotice] = useState<Notice>(null);
  const [passwordBusy, setPasswordBusy] = useState(false);

  const [googleNotice, setGoogleNotice] = useState<Notice>(null);
  const [googleBusy, setGoogleBusy] = useState(false);

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteEmail, setDeleteEmail] = useState("");
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteNotice, setDeleteNotice] = useState<Notice>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);

  const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordNotice(null);

    if (newPassword.length < 10) {
      setPasswordNotice({
        kind: "error",
        text: "Пароль должен быть не короче 10 символов.",
      });
      return;
    }

    setPasswordBusy(true);

    if (hasPassword) {
      const { error } = await authClient.changePassword({
        currentPassword,
        newPassword,
        revokeOtherSessions: true,
      });

      if (error) {
        setPasswordNotice({ kind: "error", text: passwordErrorMessage(error) });
        setPasswordBusy(false);
        return;
      }
    } else {
      const response = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "set-password", newPassword }),
      }).catch(() => null);

      if (!response?.ok) {
        const payload = response
          ? ((await response.json().catch(() => null)) as {
              error?: string;
            } | null)
          : null;
        setPasswordNotice({
          kind: "error",
          text: passwordErrorMessage(
            payload ? { code: payload.error, message: payload.error } : null,
          ),
        });
        setPasswordBusy(false);
        return;
      }

      setHasPassword(true);
    }

    setCurrentPassword("");
    setNewPassword("");
    setPasswordBusy(false);
    setPasswordNotice({
      kind: "ok",
      text: hasPassword ? "Пароль изменён." : "Пароль задан.",
    });
  };

  const unlinkGoogle = async () => {
    setGoogleNotice(null);

    if (!googleAccountId) {
      setGoogleNotice({
        kind: "error",
        text: "Не удалось найти привязанный Google. Обновите страницу.",
      });
      return;
    }

    setGoogleBusy(true);

    const { error } = await authClient.unlinkAccount({
      accountId: googleAccountId,
    });

    if (error) {
      setGoogleNotice({
        kind: "error",
        text:
          error.code === "SESSION_NOT_FRESH"
            ? "Сессия устарела. Войдите заново и повторите."
            : "Не удалось отвязать Google. Попробуйте ещё раз.",
      });
      setGoogleBusy(false);
      return;
    }

    setGoogleLinked(false);
    setGoogleBusy(false);
    setGoogleNotice({ kind: "ok", text: "Google отвязан от аккаунта." });
  };

  const linkGoogle = async () => {
    setGoogleNotice(null);
    setGoogleBusy(true);

    const { error } = await authClient.linkSocial({
      provider: "google",
      callbackURL: "/account",
    });

    if (error) {
      setGoogleNotice({
        kind: "error",
        text: "Не удалось привязать Google. Попробуйте ещё раз.",
      });
      setGoogleBusy(false);
    }
  };

  const deleteAccount = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (deleteEmail.trim().toLowerCase() !== user.email.toLowerCase()) return;

    setDeleteBusy(true);
    setDeleteNotice(null);

    const { error } = await authClient.deleteUser({
      password: hasPassword ? deletePassword : undefined,
    });

    if (error) {
      setDeleteNotice({
        kind: "error",
        text: hasPassword
          ? "Не удалось удалить аккаунт. Проверьте пароль."
          : "Не удалось удалить аккаунт. Попробуйте ещё раз.",
      });
      setDeleteBusy(false);
      return;
    }
    clearProgressLocalStorage();
    clearAuthUserCache();
    window.location.href = "/";
  };

  const initial = (user.name || user.email).slice(0, 1).toUpperCase();
  const created = dateFormatter.format(new Date(user.createdAt));

  const signOut = async () => {
    await authClient.signOut();
    clearProgressLocalStorage();
    clearAuthUserCache();
    window.location.href = "/";
  };

  return (
    <div className="space-y-6">
      <section className="panel flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between lg:p-8">
        <div className="flex min-w-0 items-center gap-4">
          {user.image ? (
            <img
              src={user.image}
              alt=""
              className="size-16 shrink-0 border-[3px] border-border object-cover"
              referrerPolicy="no-referrer"
            />
          ) : (
            <span className="inline-flex size-16 shrink-0 items-center justify-center border-[3px] border-border bg-accent font-mono text-2xl font-extrabold text-accent-ink">
              {initial}
            </span>
          )}
          <div className="min-w-0">
            <h2 className="truncate font-mono text-lg font-extrabold text-text">
              {user.name}
            </h2>
            <p className="mt-1 truncate font-mono text-xs text-text-secondary">
              {user.email}
            </p>
            <p className="mt-1 font-mono text-xs text-text-tertiary">
              Аккаунт создан {created}
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm shrink-0 self-start sm:self-center"
          onClick={signOut}
        >
          <SignOut size={16} weight="bold" />
          Выйти
        </button>
      </section>

      <section className="panel p-6 lg:p-8">
        <h2 className="font-mono text-sm font-extrabold uppercase tracking-wider text-text">
          {hasPassword ? "Смена пароля" : "Пароль не задан"}
        </h2>
        <p className="mt-2 text-sm text-text-secondary">
          {hasPassword
            ? "Новый пароль от 10 символов. Остальные сессии будут завершены."
            : "Вы вошли через Google. Задайте пароль, чтобы входить по email."}
        </p>

        <form onSubmit={changePassword} className="mt-5 max-w-md" noValidate>
          <div className="space-y-4">
            {hasPassword && (
              <div>
                <label htmlFor="account-current-password" className="auth-label">
                  Текущий пароль
                </label>
                <input
                  id="account-current-password"
                  type="password"
                  className="field"
                  autoComplete="current-password"
                  required
                  value={currentPassword}
                  onChange={(event) => setCurrentPassword(event.target.value)}
                />
              </div>
            )}

            <div>
              <label htmlFor="account-new-password" className="auth-label">
                Новый пароль
              </label>
              <input
                id="account-new-password"
                type="password"
                className="field"
                autoComplete="new-password"
                minLength={10}
                required
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
              />
            </div>
          </div>

          {passwordNotice && (
            <p
              className={
                passwordNotice.kind === "ok"
                  ? "auth-note mt-4"
                  : "auth-error mt-4"
              }
              role="status"
            >
              {passwordNotice.text}
            </p>
          )}

          <button
            type="submit"
            className="btn btn-primary btn-md mt-5"
            disabled={passwordBusy}
          >
            {passwordBusy
              ? "Сохраняем…"
              : hasPassword
                ? "Изменить пароль"
                : "Задать пароль"}
          </button>
        </form>
      </section>

      {(googleEnabled || googleLinked) && (
        <section className="panel p-6 lg:p-8">
          <h2 className="font-mono text-sm font-extrabold uppercase tracking-wider text-text">
            Google
          </h2>
          <p className="mt-2 text-sm text-text-secondary">
            {googleLinked
              ? "Google привязан. Через него можно входить без пароля."
              : "Привяжите Google, чтобы входить одним нажатием."}
          </p>

          {googleNotice && (
            <p
              className={
                googleNotice.kind === "ok" ? "auth-note mt-4" : "auth-error mt-4"
              }
              role="status"
            >
              {googleNotice.text}
            </p>
          )}

          <div className="mt-5 flex flex-wrap items-center gap-3">
            {googleLinked ? (
              <button
                type="button"
                className="btn btn-secondary btn-md"
                disabled={googleBusy || !hasPassword}
                onClick={unlinkGoogle}
                title={
                  hasPassword
                    ? undefined
                    : "Сначала задайте пароль, иначе не останется способа входа."
                }
              >
                Отвязать Google
              </button>
            ) : (
              googleEnabled && (
                <button
                  type="button"
                  className="btn btn-secondary btn-md"
                  disabled={googleBusy}
                  onClick={linkGoogle}
                >
                  <GoogleLogo size={16} weight="bold" />
                  Привязать Google
                </button>
              )
            )}
          </div>

          {googleLinked && !hasPassword && (
            <p className="mt-3 font-mono text-xs text-text-tertiary">
              Чтобы отвязать Google, сначала задайте пароль.
            </p>
          )}
        </section>
      )}

      <section className="panel border-pale-red-text p-6 lg:p-8">
        <h2 className="flex items-center gap-2 font-mono text-sm font-extrabold uppercase tracking-wider text-pale-red-text">
          <Warning size={18} weight="bold" />
          Удаление аккаунта
        </h2>
        <p className="mt-2 text-sm text-text-secondary">
          Данные аккаунта удаляются без возможности восстановления. Прогресс на
          этом устройстве тоже будет очищен.
        </p>

        {!deleteOpen ? (
          <button
            type="button"
            className="btn btn-danger btn-md mt-5"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash size={16} weight="bold" />
            Удалить аккаунт
          </button>
        ) : (
          <form onSubmit={deleteAccount} className="mt-5 max-w-md" noValidate>
            <p className="text-sm text-text-secondary">
              Введите <strong>{user.email}</strong>, чтобы подтвердить.
            </p>

            <div className="mt-4 space-y-4">
              <div>
                <label htmlFor="delete-email" className="auth-label">
                  Email
                </label>
                <input
                  id="delete-email"
                  type="email"
                  className="field"
                  autoComplete="email"
                  required
                  value={deleteEmail}
                  onChange={(event) => setDeleteEmail(event.target.value)}
                />
              </div>

              {hasPassword && (
                <div>
                  <label htmlFor="delete-password" className="auth-label">
                    Пароль
                  </label>
                  <input
                    id="delete-password"
                    type="password"
                    className="field"
                    autoComplete="current-password"
                    required
                    value={deletePassword}
                    onChange={(event) => setDeletePassword(event.target.value)}
                  />
                </div>
              )}
            </div>

            {deleteNotice && (
              <p className="auth-error mt-4" role="alert">
                {deleteNotice.text}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="submit"
                className="btn btn-danger btn-md"
                disabled={
                  deleteBusy ||
                  deleteEmail.trim().toLowerCase() !== user.email.toLowerCase()
                }
              >
                {deleteBusy ? "Удаляем…" : "Удалить навсегда"}
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-md"
                disabled={deleteBusy}
                onClick={() => {
                  setDeleteOpen(false);
                  setDeleteEmail("");
                  setDeletePassword("");
                  setDeleteNotice(null);
                }}
              >
                Отмена
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
