import { GoogleLogo, SignOut, Trash, Warning } from "@phosphor-icons/react";
import { useEffect, useState } from "react";
import { authClient } from "../../lib/auth-client";
import { clearAuthUserCache } from "../../lib/auth-cache";
import { passwordErrorMessage } from "../../lib/auth-errors";
import { PASSWORD_MIN } from "../../lib/auth-validation";
import { clearProgressLocalStorage } from "../../lib/progress/local-keys";
import {
  getSyncStatus,
  subscribeSyncStatus,
  type SyncStatus,
} from "../../lib/progress/sync";
import { clearOfflineData, revokeOfflineAccess } from "../../lib/offline/access";
import { OfflineSectionsPanel } from "../offline/OfflineSectionsPanel";
import { AuthField } from "./AuthField";

interface AccountUser {
  id: string;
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

const SYNC_LABELS: Record<SyncStatus, string> = {
  idle: "Проверяем синхронизацию…",
  syncing: "Синхронизация…",
  synced: "Прогресс синхронизирован",
  error: "Есть неотправленные изменения или ошибка синхронизации",
  offline: "Офлайн: изменения сохранятся на устройстве и отправятся позже",
};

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
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(getSyncStatus());
  const [exportBusy, setExportBusy] = useState(false);
  const [exportNotice, setExportNotice] = useState<Notice>(null);

  useEffect(() => {
    setSyncStatus(getSyncStatus());
    return subscribeSyncStatus(setSyncStatus);
  }, []);

  const exportProgress = async () => {
    setExportBusy(true);
    setExportNotice(null);

    try {
      const response = await fetch("/api/account/export", {
        credentials: "same-origin",
      });
      if (!response.ok) throw new Error("failed");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "prepra-progress.json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExportNotice({ kind: "ok", text: "Файл прогресса скачан." });
    } catch {
      setExportNotice({
        kind: "error",
        text: "Не удалось экспортировать прогресс. Попробуйте ещё раз.",
      });
    } finally {
      setExportBusy(false);
    }
  };

  const changePassword = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPasswordNotice(null);

    if (newPassword.length < PASSWORD_MIN) {
      setPasswordNotice({
        kind: "error",
        text: `Пароль должен быть не короче ${PASSWORD_MIN} символов.`,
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
    await clearOfflineData(user.id).catch(() => undefined);
    window.location.href = "/";
  };

  const initial = (user.name || user.email).slice(0, 1).toUpperCase();
  const created = dateFormatter.format(new Date(user.createdAt));

  const signOut = async () => {
    try {
      await authClient.signOut();
    } finally {
      await revokeOfflineAccess().catch(() => undefined);
      clearProgressLocalStorage();
      clearAuthUserCache();
      window.location.href = "/";
    }
  };

  const emailConfirmed =
    deleteEmail.trim().toLowerCase() === user.email.toLowerCase();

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
            <p
              className="mt-1 font-mono text-xs text-text-secondary"
              role="status"
              aria-live="polite"
            >
              {SYNC_LABELS[syncStatus]}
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

      <OfflineSectionsPanel userId={user.id} />

      <section className="panel p-6 lg:p-8" aria-labelledby="account-export">
        <h2
          id="account-export"
          className="font-mono text-sm font-extrabold uppercase tracking-wider text-text"
        >
          Экспорт прогресса
        </h2>
        <p className="mt-2 max-w-lg text-sm text-text-secondary">
          Скачать прочитанные статьи, тесты, практику и интервью в JSON.
        </p>
        {exportNotice && (
          <p
            className={
              exportNotice.kind === "ok" ? "auth-note mt-4" : "auth-error mt-4"
            }
            role={exportNotice.kind === "ok" ? "status" : "alert"}
          >
            {exportNotice.text}
          </p>
        )}
        <button
          type="button"
          className="btn btn-secondary btn-md mt-5"
          disabled={exportBusy}
          onClick={exportProgress}
        >
          {exportBusy ? "Экспортируем…" : "Скачать JSON"}
        </button>
      </section>

      <div className="panel divide-y-[3px] divide-border">
        <section className="p-6 lg:p-8" aria-labelledby="account-password">
          <h2
            id="account-password"
            className="font-mono text-sm font-extrabold uppercase tracking-wider text-text"
          >
            {hasPassword ? "Смена пароля" : "Пароль не задан"}
          </h2>
          <p className="mt-2 max-w-lg text-sm text-text-secondary">
            {hasPassword
              ? `Новый пароль от ${PASSWORD_MIN} символов. Остальные сессии будут завершены.`
              : "Вы вошли через Google. Задайте пароль, чтобы входить по email."}
          </p>

          <form onSubmit={changePassword} className="mt-5 max-w-md" noValidate>
            <fieldset disabled={passwordBusy} className="space-y-4">
              {hasPassword && (
                <AuthField
                  id="account-current-password"
                  label="Текущий пароль"
                  type="password"
                  value={currentPassword}
                  onChange={setCurrentPassword}
                  autoComplete="current-password"
                  required
                />
              )}

              <AuthField
                id="account-new-password"
                label="Новый пароль"
                type="password"
                value={newPassword}
                onChange={setNewPassword}
                autoComplete="new-password"
                hint={`Минимум ${PASSWORD_MIN} символов.`}
                minLength={PASSWORD_MIN}
                required
              />
            </fieldset>

            {passwordNotice && (
              <p
                className={
                  passwordNotice.kind === "ok"
                    ? "auth-note mt-4"
                    : "auth-error mt-4"
                }
                role={passwordNotice.kind === "ok" ? "status" : "alert"}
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
          <section className="p-6 lg:p-8" aria-labelledby="account-google">
            <h2
              id="account-google"
              className="font-mono text-sm font-extrabold uppercase tracking-wider text-text"
            >
              Google
            </h2>
            <p className="mt-2 max-w-lg text-sm text-text-secondary">
              {googleLinked
                ? "Google привязан. Через него можно входить без пароля."
                : "Привяжите Google, чтобы входить одним нажатием."}
            </p>

            {googleNotice && (
              <p
                className={
                  googleNotice.kind === "ok"
                    ? "auth-note mt-4"
                    : "auth-error mt-4"
                }
                role={googleNotice.kind === "ok" ? "status" : "alert"}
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
              <p className="auth-help mt-3">
                Чтобы отвязать Google, сначала задайте пароль.
              </p>
            )}
          </section>
        )}
      </div>

      <section
        className="panel border-pale-red-text p-6 lg:p-8"
        aria-labelledby="account-delete"
      >
        <h2
          id="account-delete"
          className="flex items-center gap-2 font-mono text-sm font-extrabold uppercase tracking-wider text-pale-red-text"
        >
          <Warning size={18} weight="bold" />
          Удаление аккаунта
        </h2>
        <p className="mt-2 max-w-lg text-sm text-text-secondary">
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

            <fieldset disabled={deleteBusy} className="mt-4 space-y-4">
              <AuthField
                id="delete-email"
                label="Email"
                type="email"
                value={deleteEmail}
                onChange={setDeleteEmail}
                autoComplete="email"
                required
              />

              {hasPassword && (
                <AuthField
                  id="delete-password"
                  label="Пароль"
                  type="password"
                  value={deletePassword}
                  onChange={setDeletePassword}
                  autoComplete="current-password"
                  required
                />
              )}
            </fieldset>

            {deleteNotice && (
              <p className="auth-error mt-4" role="alert">
                {deleteNotice.text}
              </p>
            )}

            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="submit"
                className="btn btn-danger btn-md"
                disabled={deleteBusy || !emailConfirmed}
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
