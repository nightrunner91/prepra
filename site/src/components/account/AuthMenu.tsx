import { SignOut, UserCircle } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { authClient } from "../../lib/auth-client";
import { clearProgressLocalStorage } from "../../lib/progress/local-keys";
import { withBase } from "../../lib/urls";

export function AuthMenu() {
  const { data: session, isPending } = authClient.useSession();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const signOut = async () => {
    setSigningOut(true);
    try {
      await authClient.signOut();
      clearProgressLocalStorage();
      window.location.href = withBase("/");
    } finally {
      setSigningOut(false);
    }
  };

  if (isPending) {
    return (
      <div
        className="h-10 w-10 shrink-0 animate-pulse border-2 border-border bg-surface-alt"
        aria-hidden="true"
      />
    );
  }

  if (!session) {
    return (
      <a href={withBase("/login")} className="btn btn-secondary btn-md">
        Войти
      </a>
    );
  }

  const user = session.user;
  const initial = (user.name || user.email).slice(0, 1).toUpperCase();

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className="icon-btn overflow-hidden"
        aria-label="Меню аккаунта"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {user.image ? (
          <img
            src={user.image}
            alt=""
            className="h-full w-full object-cover"
            referrerPolicy="no-referrer"
          />
        ) : (
          <span className="font-mono text-sm font-extrabold">{initial}</span>
        )}
      </button>

      {open && (
        <div
          className="dropdown-menu absolute right-0 top-full z-50 mt-2 w-64 border-2 border-border bg-surface p-2"
          role="menu"
          aria-label="Аккаунт"
        >
          <div className="border-b-2 border-border px-3 pb-3 pt-2">
            <p className="truncate font-mono text-xs font-bold text-text">
              {user.name}
            </p>
            <p className="mt-1 truncate font-mono text-xs text-text-tertiary">
              {user.email}
            </p>
          </div>

          <a
            href={withBase("/account")}
            className="mt-2 flex items-center gap-2 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-text-secondary transition-colors hover:bg-surface-alt hover:text-text"
            role="menuitem"
            onClick={() => setOpen(false)}
          >
            <UserCircle size={16} weight="bold" />
            Аккаунт
          </a>

          <button
            type="button"
            className="flex w-full items-center gap-2 px-3 py-2 font-mono text-xs font-bold uppercase tracking-wider text-text-secondary transition-colors hover:bg-surface-alt hover:text-text disabled:opacity-40"
            role="menuitem"
            disabled={signingOut}
            onClick={signOut}
          >
            <SignOut size={16} weight="bold" />
            {signingOut ? "Выходим…" : "Выйти"}
          </button>
        </div>
      )}
    </div>
  );
}
