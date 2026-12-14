import { deletePagesCache } from "./cache";
import { broadcastOfflineChange } from "./events";
import {
  OFFLINE_ACCESS_KEY,
  deleteOfflineAccess,
  deleteOfflineMeta,
  emptyOfflineMeta,
  getOfflineAccess,
  getOfflineMeta,
  listOfflineMetas,
  putOfflineAccess,
  putOfflineMeta,
} from "./meta";

/**
 * Доступ — это отдельный маркер в IndexedDB. Сами копии при выходе
 * не удаляются: пользователь вернётся тем же аккаунтом и получит их
 * без повторной загрузки. Service worker отдаёт страницы только при
 * активном маркере с совпадающим userId.
 */
export async function activateOfflineAccess(userId: string): Promise<void> {
  const now = Date.now();

  await putOfflineAccess({
    key: OFFLINE_ACCESS_KEY,
    userId,
    active: true,
    updatedAt: now,
  });

  if (!(await getOfflineMeta(userId))) {
    await putOfflineMeta(emptyOfflineMeta(userId));
  }

  broadcastOfflineChange();
}

export async function revokeOfflineAccess(): Promise<void> {
  const current = await getOfflineAccess();

  await putOfflineAccess({
    key: OFFLINE_ACCESS_KEY,
    userId: current?.userId ?? null,
    active: false,
    updatedAt: Date.now(),
  });

  broadcastOfflineChange();
}

export async function getActiveUserId(): Promise<string | null> {
  const access = await getOfflineAccess();
  return access?.active && access.userId ? access.userId : null;
}

export async function clearOfflineData(userId: string): Promise<void> {
  await deletePagesCache(userId);
  await deleteOfflineMeta(userId);

  const access = await getOfflineAccess();
  if (access?.userId === userId) {
    await deleteOfflineAccess();
  }

  broadcastOfflineChange();
}

export async function clearOtherUsersData(
  currentUserId: string,
): Promise<void> {
  const metas = await listOfflineMetas();

  await Promise.all(
    metas
      .filter((meta) => meta.ownerId !== currentUserId)
      .map(async (meta) => {
        await deletePagesCache(meta.ownerId);
        await deleteOfflineMeta(meta.ownerId);
      }),
  );

  broadcastOfflineChange();
}
