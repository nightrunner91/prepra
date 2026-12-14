import {
  ArrowsClockwise,
  HardDrive,
  Trash,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { activateOfflineAccess, clearOtherUsersData } from "../../lib/offline/access";
import {
  broadcastOfflineChange,
  subscribeOfflineChange,
} from "../../lib/offline/events";
import {
  downloadSection,
  isOfflineSupported,
  removeSavedSection,
  type DownloadProgress,
} from "../../lib/offline/download";
import {
  describeDiff,
  fetchOfflineManifest,
  formatBytes,
  getSectionUpdates,
  type OfflineManifest,
  type SectionUpdate,
} from "../../lib/offline/manifest";
import {
  deletePagesCache,
} from "../../lib/offline/cache";
import {
  getOfflineMeta,
  listOfflineMetas,
  deleteOfflineMeta,
  type OfflineMetaRecord,
  type SavedSection,
} from "../../lib/offline/meta";
import { verifyOfflineSession } from "../../lib/offline/session";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { ProgressBar } from "../ui/ProgressBar";

interface OfflineSectionsPanelProps {
  userId: string;
}

interface OfflineRow {
  saved: SavedSection;
  update: SectionUpdate | null;
}

type Notice = { kind: "ok" | "error"; text: string } | null;

const dateFormatter = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

export function OfflineSectionsPanel({ userId }: OfflineSectionsPanelProps) {
  const [unsupported, setUnsupported] = useState(false);
  const [loading, setLoading] = useState(true);
  const [manifest, setManifest] = useState<OfflineManifest | null>(null);
  const [meta, setMeta] = useState<OfflineMetaRecord | null>(null);
  const [rows, setRows] = useState<OfflineRow[]>([]);
  const [otherMetas, setOtherMetas] = useState<OfflineMetaRecord[]>([]);
  const [storage, setStorage] = useState<{
    usage: number;
    quota: number;
  } | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyAll, setBusyAll] = useState(false);
  const [progress, setProgress] = useState<DownloadProgress | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmOther, setConfirmOther] = useState(false);

  const refresh = useCallback(async () => {
    if (!isOfflineSupported()) {
      setUnsupported(true);
      setLoading(false);
      return;
    }

    const [currentMeta, allMetas, currentManifest] = await Promise.all([
      getOfflineMeta(userId).catch(() => null),
      listOfflineMetas().catch(() => [] as OfflineMetaRecord[]),
      fetchOfflineManifest().catch(() => null),
    ]);

    const effectiveManifest =
      currentManifest && currentManifest.buildId ? currentManifest : null;
    const updates = effectiveManifest
      ? getSectionUpdates(effectiveManifest, currentMeta)
      : {};

    setManifest(effectiveManifest);
    setMeta(currentMeta);
    setOtherMetas(
      allMetas.filter(
        (item) =>
          item.ownerId !== userId &&
          Object.keys(item.sections ?? {}).length > 0,
      ),
    );

    setRows(
      Object.values(currentMeta?.sections ?? {}).map((saved) => ({
        saved,
        update: updates[saved.sectionId] ?? null,
      })),
    );

    try {
      const estimate = await navigator.storage?.estimate?.();
      if (estimate) {
        setStorage({
          usage: estimate.usage ?? 0,
          quota: estimate.quota ?? 0,
        });
      }
    } catch {
      setStorage(null);
    }

    setLoading(false);
  }, [userId]);

  useEffect(() => {
    void activateOfflineAccess(userId).catch(() => undefined);
  }, [userId]);

  useEffect(() => {
    void refresh();
    return subscribeOfflineChange(() => {
      void refresh();
    });
  }, [refresh]);

  const updateOne = async (saved: SavedSection) => {
    if (!manifest) {
      setNotice({
        kind: "error",
        text: "Не удалось проверить обновления: манифест сборки недоступен.",
      });
      return;
    }

    const session = await verifyOfflineSession();
    if (!session.reachable || !session.userId) {
      setNotice({
        kind: "error",
        text: "Сессия не подтверждена. Войдите в аккаунт и повторите.",
      });
      return;
    }

    setNotice(null);
    setBusyId(saved.sectionId);
    setProgress({ loaded: 0, total: 0, bytesLoaded: 0, bytesTotal: 0 });

    try {
      await downloadSection({
        userId: session.userId,
        sectionId: saved.sectionId,
        manifest,
        meta,
        onProgress: setProgress,
      });
      setNotice({ kind: "ok", text: `Раздел «${saved.label}» обновлён.` });
    } catch (error) {
      setNotice({
        kind: "error",
        text:
          error instanceof Error
            ? error.message
            : "Не удалось обновить раздел.",
      });
    } finally {
      setBusyId(null);
      setProgress(null);
      await refresh();
    }
  };

  const updateAll = async () => {
    if (!manifest || rows.length === 0) return;

    const session = await verifyOfflineSession();
    if (!session.reachable || !session.userId) {
      setNotice({
        kind: "error",
        text: "Сессия не подтверждена. Войдите в аккаунт и повторите.",
      });
      return;
    }

    setBusyAll(true);
    setNotice(null);
    let updated = 0;
    const failed: string[] = [];

    for (const row of rows) {
      setBusyId(row.saved.sectionId);
      setProgress({ loaded: 0, total: 0, bytesLoaded: 0, bytesTotal: 0 });

      try {
        await downloadSection({
          userId: session.userId,
          sectionId: row.saved.sectionId,
          manifest,
          meta,
          onProgress: setProgress,
        });
        updated += 1;
      } catch {
        failed.push(row.saved.label);
      }
    }

    setBusyId(null);
    setBusyAll(false);
    setProgress(null);
    setNotice(
      failed.length > 0
        ? {
            kind: "error",
            text: `Обновлено разделов: ${updated}. Не удалось: ${failed.join(", ")}.`,
          }
        : { kind: "ok", text: `Обновлено разделов: ${updated}.` },
    );
    await refresh();
  };

  const removeOne = async (saved: SavedSection) => {
    await removeSavedSection(userId, saved.sectionId).catch(() => undefined);
    setNotice({ kind: "ok", text: `Копия раздела «${saved.label}» удалена.` });
    await refresh();
  };

  const clearAll = async () => {
    setConfirmClear(false);
    setBusyAll(true);

    try {
      await deletePagesCache(userId);
      await deleteOfflineMeta(userId);
      setNotice({ kind: "ok", text: "Все офлайн-копии удалены." });
      broadcastOfflineChange();
    } catch {
      setNotice({
        kind: "error",
        text: "Не удалось удалить копии. Попробуйте ещё раз.",
      });
    } finally {
      setBusyAll(false);
      await refresh();
    }
  };

  const clearOther = async () => {
    setConfirmOther(false);
    setBusyAll(true);

    try {
      await clearOtherUsersData(userId);
      setNotice({ kind: "ok", text: "Копии других аккаунтов удалены." });
    } catch {
      setNotice({
        kind: "error",
        text: "Не удалось удалить копии других аккаунтов.",
      });
    } finally {
      setBusyAll(false);
      await refresh();
    }
  };

  const savedBytes = rows.reduce((sum, row) => sum + row.saved.bytes, 0);

  return (
    <section className="panel p-6 lg:p-8" aria-labelledby="account-offline">
      <h2
        id="account-offline"
        className="flex items-center gap-2 font-mono text-sm font-extrabold uppercase tracking-wider text-text"
      >
        <HardDrive size={18} weight="bold" />
        Офлайн-доступ
      </h2>
      <p className="mt-2 max-w-lg text-sm text-text-secondary">
        Разделы теории, сохранённые на этом устройстве. Файлы не
        синхронизируются между устройствами.
      </p>

      {notice && (
        <p
          className={notice.kind === "ok" ? "auth-note mt-4" : "auth-error mt-4"}
          role={notice.kind === "ok" ? "status" : "alert"}
        >
          {notice.text}
        </p>
      )}

      {unsupported ? (
        <p className="mt-4 text-sm text-text-secondary">
          Браузер не поддерживает офлайн-режим.
        </p>
      ) : loading ? (
        <p className="mt-4 text-sm text-text-secondary">
          Загружаем сохранённые разделы…
        </p>
      ) : rows.length === 0 ? (
        <p className="mt-4 text-sm text-text-secondary">
          Разделы не сохранены. Откройте раздел теории и нажмите «Скачать для
          офлайна».
        </p>
      ) : (
        <>
          <ul className="mt-5 border-t-[3px] border-border">
            {rows.map((row) => {
              const { saved, update } = row;
              const busy = busyId === saved.sectionId;
              const status = describeStatus(saved, update, Boolean(manifest));

              return (
                <li
                  key={saved.sectionId}
                  className="flex flex-col gap-3 border-b-2 border-border py-4 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0">
                    <a
                      href={saved.href}
                      className="font-mono text-sm font-extrabold text-text underline decoration-2 underline-offset-4"
                    >
                      {saved.label}
                    </a>
                    <p className="mt-1 text-xs text-text-secondary">
                      {saved.articleCount} статей · {formatBytes(saved.bytes)} ·
                      сохранено {dateFormatter.format(new Date(saved.savedAt))}
                      {saved.updatedAt !== saved.savedAt
                        ? ` · обновлено ${dateFormatter.format(new Date(saved.updatedAt))}`
                        : ""}
                    </p>
                    <p className="mt-1 text-xs text-text-tertiary">
                      {status.text}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    {(update?.hasChanges || saved.status === "partial") && (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        disabled={busy || busyAll || !manifest}
                        onClick={() => updateOne(saved)}
                      >
                        <ArrowsClockwise size={14} weight="bold" />
                        {saved.status === "partial"
                          ? "Продолжить"
                          : "Обновить"}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={busy || busyAll}
                      onClick={() => removeOne(saved)}
                    >
                      <Trash size={14} weight="bold" />
                      Удалить
                    </button>
                  </div>

                  {busy && progress && (
                    <div className="w-full sm:basis-full">
                      <ProgressBar
                        value={progress.loaded}
                        max={Math.max(progress.total, 1)}
                      />
                      <p className="mt-1 text-xs text-text-tertiary">
                        {progress.loaded} из {progress.total} файлов
                      </p>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-text-tertiary">
              Сохранено {formatBytes(savedBytes)}
              {storage && storage.quota > 0
                ? ` · занято на устройстве ${formatBytes(storage.usage)} из ${formatBytes(storage.quota)}`
                : ""}
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={busyAll || busyId !== null}
                onClick={updateAll}
              >
                <ArrowsClockwise size={14} weight="bold" />
                Обновить все
              </button>
              <button
                type="button"
                className="btn btn-danger btn-sm"
                disabled={busyAll || busyId !== null}
                onClick={() => setConfirmClear(true)}
              >
                <Trash size={14} weight="bold" />
                Удалить все копии
              </button>
            </div>
          </div>
        </>
      )}

      {otherMetas.length > 0 && (
        <div className="mt-5 border-t-2 border-border pt-4">
          <p className="text-xs text-text-secondary">
            На устройстве есть офлайн-копии другого аккаунта. Пока в него не
            вошли, они недоступны.
          </p>
          <button
            type="button"
            className="btn btn-ghost btn-sm mt-3"
            disabled={busyAll}
            onClick={() => setConfirmOther(true)}
          >
            <Trash size={14} weight="bold" />
            Удалить их
          </button>
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        title="Удалить все копии?"
        description="Сохранённые разделы исчезнут с этого устройства. Скачать их снова можно в любой момент."
        confirmLabel="Удалить"
        onConfirm={clearAll}
        onCancel={() => setConfirmClear(false)}
      />

      <ConfirmDialog
        open={confirmOther}
        title="Удалить копии другого аккаунта?"
        description="Файлы другого аккаунта на этом устройстве будут удалены. Его данные в аккаунте останутся на сервере."
        confirmLabel="Удалить"
        onConfirm={clearOther}
        onCancel={() => setConfirmOther(false)}
      />
    </section>
  );
}

function describeStatus(
  saved: SavedSection,
  update: SectionUpdate | null,
  manifestAvailable: boolean,
): { text: string } {
  if (saved.status === "partial") {
    return { text: "Обновление прервано — можно продолжить." };
  }

  if (!update) {
    return {
      text: manifestAvailable
        ? "Не удалось проверить обновления."
        : "Актуальность проверим при подключении.",
    };
  }

  if (update.hasChanges) {
    const description = describeDiff(update);
    return {
      text: description
        ? `Есть обновления: ${description}.`
        : update.coreChanged
          ? "Есть обновления общих страниц теории."
          : "Есть обновления общих файлов интерфейса.",
    };
  }

  return { text: "Актуально." };
}
