import {
  ArrowsClockwise,
  CircleNotch,
  CloudArrowDown,
  CloudCheck,
  X,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { readCachedAuthUser } from "../../lib/auth-cache";
import { withBase } from "../../lib/urls";
import { activateOfflineAccess } from "../../lib/offline/access";
import {
  downloadSection,
  isOfflineSupported,
  type OfflineDownloadError,
} from "../../lib/offline/download";
import {
  describeDiff,
  diffSection,
  fetchOfflineManifest,
  findManifestSection,
  formatBytes,
  type OfflineManifest,
  type SectionDiff,
} from "../../lib/offline/manifest";
import {
  getOfflineMeta,
  type SavedSection,
} from "../../lib/offline/meta";
import { verifyOfflineSession } from "../../lib/offline/session";

interface OfflineSectionButtonProps {
  sectionId: string;
  sectionLabel: string;
}

type ButtonStatus =
  | "loading"
  | "unsupported"
  | "dev"
  | "guest"
  | "idle"
  | "saved"
  | "update"
  | "downloading"
  | "error";

export function OfflineSectionButton({
  sectionId,
  sectionLabel,
}: OfflineSectionButtonProps) {
  const [status, setStatus] = useState<ButtonStatus>("loading");
  const [open, setOpen] = useState(false);
  const [manifest, setManifest] = useState<OfflineManifest | null>(null);
  const [saved, setSaved] = useState<SavedSection | null>(null);
  const [diff, setDiff] = useState<SectionDiff | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [nextPath, setNextPath] = useState("/");
  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const panelId = `offline-panel-${sectionId}`;

  useEffect(() => {
    let cancelled = false;

    setNextPath(`${window.location.pathname}${window.location.search}`);

    const load = async () => {
      if (!isOfflineSupported()) {
        setStatus("unsupported");
        return;
      }

      const cached = readCachedAuthUser();
      let activeUserId = cached?.id ?? null;

      if (!activeUserId) {
        const session = await verifyOfflineSession();
        if (cancelled) return;
        activeUserId = session.userId;
      }

      if (!activeUserId) {
        setStatus("guest");
        return;
      }

      if (cancelled) return;
      setUserId(activeUserId);

      let currentManifest: OfflineManifest | null = null;
      try {
        currentManifest = await fetchOfflineManifest();
      } catch {
        currentManifest = null;
      }

      if (cancelled) return;

      const meta = await getOfflineMeta(activeUserId).catch(() => null);
      const currentSaved = meta?.sections[sectionId] ?? null;

      if (currentSaved) {
        setSaved(currentSaved);
      }

      if (!currentManifest) {
        setStatus(currentSaved ? "saved" : "error");
        if (!currentSaved) {
          setError(
            navigator.onLine
              ? "Не удалось загрузить манифест офлайна. Обновите страницу."
              : "Нет соединения. Сохранённую копию можно открыть офлайн.",
          );
        }
        return;
      }

      if (!currentManifest.buildId) {
        setStatus("dev");
        return;
      }

      const manifestSection = findManifestSection(currentManifest, sectionId);
      if (!manifestSection) {
        setStatus("error");
        setError("Раздел не найден в манифесте сборки. Обновите страницу.");
        return;
      }

      setManifest(currentManifest);

      if (currentSaved) {
        const currentDiff = diffSection(
          manifestSection,
          currentSaved,
          currentManifest.assets.map((asset) => asset.url),
          currentManifest.core,
        );
        setDiff(currentDiff);
        setStatus(currentDiff.hasChanges ? "update" : "saved");
      } else {
        setStatus("idle");
      }
    };

    void load();

    return () => {
      cancelled = true;
      controllerRef.current?.abort();
    };
  }, [sectionId]);

  // Поповер ведёт себя как меню: закрывается по клику мимо и по Escape.
  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current?.contains(event.target as Node)) return;
      setOpen(false);
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      triggerRef.current?.focus();
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);

    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const startDownload = async () => {
    if (!manifest || !userId) return;

    setError(null);

    const session = await verifyOfflineSession();
    if (!session.reachable) {
      setError("Не удалось проверить сессию. Проверьте соединение и повторите.");
      setStatus("error");
      return;
    }

    if (!session.userId) {
      setUserId(null);
      setStatus("guest");
      return;
    }

    setUserId(session.userId);
    await activateOfflineAccess(session.userId).catch(() => undefined);

    const controller = new AbortController();
    controllerRef.current = controller;
    setStatus("downloading");

    try {
      const result = await downloadSection({
        userId: session.userId,
        sectionId,
        manifest,
        signal: controller.signal,
      });

      setSaved(result.section);
      setDiff(null);
      setStatus("saved");
    } catch (caught) {
      const downloadError = caught as Partial<OfflineDownloadError>;

      if (downloadError?.code === "aborted") {
        setStatus(saved ? (diff?.hasChanges ? "update" : "saved") : "idle");
      } else {
        setError(
          caught instanceof Error
            ? caught.message
            : "Не удалось сохранить раздел. Попробуйте ещё раз.",
        );
        setStatus("error");
      }
    } finally {
      controllerRef.current = null;
    }
  };

  const cancelDownload = () => {
    controllerRef.current?.abort();
  };

  if (status === "unsupported" || status === "dev") {
    return null;
  }

  const section = manifest
    ? findManifestSection(manifest, sectionId)
    : null;
  const isUpdate = status === "update" && diff !== null;
  const isLoading = status === "loading";
  const isSavedCopy = status === "saved" || isUpdate;

  const TriggerIcon =
    status === "downloading"
      ? CircleNotch
      : isUpdate
        ? ArrowsClockwise
        : isSavedCopy
          ? CloudCheck
          : CloudArrowDown;

  return (
    <div ref={rootRef} className="relative shrink-0">
      <button
        ref={triggerRef}
        type="button"
        className={`icon-btn relative ${open ? "icon-btn-solid" : ""}`}
        aria-label={triggerLabel(status, isUpdate)}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        disabled={isLoading}
        onClick={() => setOpen(!open)}
      >
        <TriggerIcon
          size={18}
          weight="bold"
          aria-hidden="true"
          className={
            status === "downloading" ? "animate-spin motion-reduce:animate-none" : ""
          }
        />
        {isUpdate && (
          <span className="filter-count" aria-hidden="true">
            !
          </span>
        )}
      </button>

      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label="Офлайн-доступ"
          className="dropdown-menu absolute right-0 top-full z-50 mt-2 w-72 max-w-[calc(100vw-2rem)] border-2 border-border bg-surface p-4 text-left"
        >
          <div className="flex items-start justify-between gap-3">
            <p className="eyebrow text-text-secondary">Офлайн-доступ</p>
            <button
              type="button"
              className="-mr-2 -mt-2 inline-flex size-8 items-center justify-center text-text-tertiary transition-colors hover:text-text focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-strong"
              aria-label="Закрыть"
              onClick={() => setOpen(false)}
            >
              <X size={14} weight="bold" />
            </button>
          </div>

          {status === "guest" && (
            <>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Войдите в аккаунт — раздел «{sectionLabel}» сохранится на этом
                устройстве и откроется без сети.
              </p>
              <a
                className="btn btn-primary btn-sm mt-4 w-full"
                href={`${withBase("/register")}?next=${encodeURIComponent(nextPath)}`}
              >
                Войти
              </a>
            </>
          )}

          {status === "downloading" && (
            <>
              <p
                className="mt-3 flex items-center gap-2 text-sm text-text-secondary"
                aria-live="polite"
              >
                <CircleNotch
                  size={16}
                  weight="bold"
                  aria-hidden="true"
                  className="animate-spin motion-reduce:animate-none"
                />
                Сохраняем раздел…
              </p>
              <button
                type="button"
                className="btn btn-ghost btn-sm mt-3 w-full"
                onClick={cancelDownload}
              >
                Отменить
              </button>
            </>
          )}

          {status === "error" && (
            <>
              <p className="auth-error mt-3" role="alert">
                {error}
              </p>
              <button
                type="button"
                className="btn btn-secondary btn-sm mt-3 w-full"
                onClick={startDownload}
                disabled={!manifest}
              >
                <CloudArrowDown size={16} weight="bold" />
                Повторить
              </button>
            </>
          )}

          {status === "idle" && (
            <>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                Раздел «{sectionLabel}» вместе со всеми статьями сохранится на
                этом устройстве и откроется без сети.
              </p>
              {section && (
                <p className="mt-2 font-mono text-xs font-bold uppercase tracking-wider text-text-tertiary">
                  ≈ {formatBytes(section.bytes)}
                </p>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm mt-4 w-full"
                onClick={startDownload}
                disabled={!manifest}
              >
                <CloudArrowDown size={16} weight="bold" />
                Скачать для офлайна
              </button>
            </>
          )}

          {isUpdate && (
            <>
              <p className="mt-2 text-sm leading-relaxed text-text-secondary">
                {diff && describeDiff(diff)
                  ? `Есть обновления: ${describeDiff(diff)}.`
                  : diff?.coreChanged
                    ? "Обновились общие страницы теории."
                    : "Обновились общие файлы интерфейса."}
              </p>
              <button
                type="button"
                className="btn btn-primary btn-sm mt-4 w-full"
                onClick={startDownload}
                disabled={!manifest}
              >
                <ArrowsClockwise size={16} weight="bold" />
                Обновить раздел
              </button>
            </>
          )}

          {status === "saved" && (
            <>
              <p className="mt-2 flex items-start gap-2 text-sm leading-relaxed text-text-secondary">
                <CloudCheck
                  size={18}
                  weight="bold"
                  aria-hidden="true"
                  className="mt-0.5 shrink-0 text-positive-text"
                />
                Копия сохранена на этом устройстве. Раздел откроется без сети.
              </p>
              {saved && (
                <span className="chip mt-3">
                  Сохранено · {formatBytes(saved.bytes)}
                </span>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function triggerLabel(status: ButtonStatus, isUpdate: boolean): string {
  if (status === "downloading") return "Сохраняем раздел для офлайна";
  if (isUpdate) return "Есть обновление офлайн-копии";
  if (status === "saved") return "Раздел сохранён для офлайна";
  return "Офлайн-доступ";
}
