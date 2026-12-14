import { DownloadSimple, X } from "@phosphor-icons/react";
import { useEffect, useRef, useState } from "react";
import { readCachedAuthUser } from "../../lib/auth-cache";
import { withBase } from "../../lib/urls";
import { activateOfflineAccess } from "../../lib/offline/access";
import {
  downloadSection,
  isOfflineSupported,
  type DownloadProgress,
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
import { ProgressBar } from "../ui/ProgressBar";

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
  const [manifest, setManifest] = useState<OfflineManifest | null>(null);
  const [saved, setSaved] = useState<SavedSection | null>(null);
  const [diff, setDiff] = useState<SectionDiff | null>(null);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [nextPath, setNextPath] = useState("/");
  const controllerRef = useRef<AbortController | null>(null);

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
    setProgress({ loaded: 0, total: 0, bytesLoaded: 0, bytesTotal: 0 });
    setStatus("downloading");

    try {
      const result = await downloadSection({
        userId: session.userId,
        sectionId,
        manifest,
        signal: controller.signal,
        onProgress: setProgress,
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
      setProgress(null);
    }
  };

  const cancelDownload = () => {
    controllerRef.current?.abort();
  };

  if (status === "loading") {
    return (
      <p className="mt-5 text-xs text-text-tertiary">
        Проверяем офлайн-доступ…
      </p>
    );
  }

  if (status === "unsupported") {
    return (
      <p className="mt-5 text-xs text-text-tertiary">
        Браузер не поддерживает офлайн-режим.
      </p>
    );
  }

  if (status === "dev") {
    return (
      <p className="mt-5 text-xs text-text-tertiary">
        Офлайн проверяется на localhost после{" "}
        <code>npm run build &amp;&amp; astro preview</code>.
      </p>
    );
  }

  if (status === "guest") {
    return (
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <a
          className="btn btn-secondary btn-sm"
          href={`${withBase("/register")}?next=${encodeURIComponent(nextPath)}`}
        >
          Войдите, чтобы скачать раздел для офлайна
        </a>
        <span className="text-xs text-text-tertiary">
          {sectionLabel} будет доступен без сети на этом устройстве.
        </span>
      </div>
    );
  }

  if (status === "downloading") {
    const loaded = progress?.loaded ?? 0;
    const total = progress?.total ?? 0;
    const bytes = progress?.bytesTotal ?? 0;

    return (
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="min-w-56 flex-1">
          <ProgressBar value={loaded} max={Math.max(total, 1)} />
          <p
            className="mt-2 text-xs text-text-secondary"
            aria-live="polite"
          >
            {total > 0
              ? `Сохраняем ${loaded} из ${total} файлов · ${formatBytes(bytes)}`
              : "Готовим загрузку…"}
          </p>
        </div>
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={cancelDownload}
        >
          <X size={14} weight="bold" />
          Отменить
        </button>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={startDownload}
        >
          <DownloadSimple size={16} weight="bold" />
          Повторить
        </button>
        <p className="auth-error" role="alert">
          {error}
        </p>
      </div>
    );
  }

  if (status === "saved" && saved) {
    return (
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <span className="chip">Сохранено · {formatBytes(saved.bytes)}</span>
        <span className="text-xs text-text-tertiary">
          {saved.articleCount} статей на этом устройстве
        </span>
      </div>
    );
  }

  const section = manifest
    ? findManifestSection(manifest, sectionId)
    : null;
  const isUpdate = status === "update" && diff !== null;
  const diffText = diff ? describeDiff(diff) : "";

  return (
    <div className="mt-5 flex flex-wrap items-center gap-3">
      <button
        type="button"
        className="btn btn-primary btn-sm"
        onClick={startDownload}
        disabled={!manifest}
      >
        <DownloadSimple size={16} weight="bold" />
        {isUpdate ? "Обновить раздел" : "Скачать для офлайна"}
      </button>
      {section && (
        <span className="text-xs text-text-tertiary">
          {isUpdate
            ? diffText ||
              (diff?.coreChanged
                ? "обновились общие страницы"
                : "обновились общие файлы")
            : `≈ ${formatBytes(section.bytes)} · ${section.articleCount} статей`}
        </span>
      )}
    </div>
  );
}
