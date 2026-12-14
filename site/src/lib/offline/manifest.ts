import { withBase } from "../urls";
import type { OfflineMetaRecord, SavedSection } from "./meta";

export const OFFLINE_MANIFEST_URL = "/offline-manifest.json";
export const OFFLINE_MANIFEST_SCHEMA = 1;

export interface ManifestPage {
  url: string;
  hash: string;
  size: number;
}

export interface ManifestAsset {
  url: string;
  size: number;
}

export interface ManifestSection {
  id: string;
  label: string;
  articleCount: number;
  pages: ManifestPage[];
  bytes: number;
}

export interface OfflineManifest {
  schema: number;
  buildId: string | null;
  generatedAt: string;
  core: ManifestPage[];
  sections: ManifestSection[];
  assets: ManifestAsset[];
  sharedBytes: number;
}

export interface SectionDiff {
  added: ManifestPage[];
  changed: ManifestPage[];
  removed: string[];
  unchanged: number;
  assetsChanged: boolean;
  coreChanged: boolean;
  hasChanges: boolean;
}

export interface SectionUpdate extends SectionDiff {
  sectionId: string;
}

export type SectionUpdates = Record<string, SectionUpdate>;

/**
 * Манифест нельзя брать из HTTP-кэша: по нему считается версия копии,
 * и устаревший ответ ломает проверку обновлений.
 */
export async function fetchOfflineManifest(): Promise<OfflineManifest> {
  const response = await fetch(withBase(OFFLINE_MANIFEST_URL), {
    cache: "no-store",
    credentials: "same-origin",
    headers: { accept: "application/json" },
  });

  if (!response.ok) {
    throw new Error(`Не удалось загрузить манифест офлайна (${response.status}).`);
  }

  const manifest = (await response.json()) as OfflineManifest;

  if (manifest?.schema !== OFFLINE_MANIFEST_SCHEMA) {
    throw new Error("Манифест офлайна имеет неподдерживаемый формат.");
  }

  return manifest;
}

export function findManifestSection(
  manifest: OfflineManifest,
  sectionId: string,
): ManifestSection | null {
  return manifest.sections.find((section) => section.id === sectionId) ?? null;
}

/**
 * Сравнивает сохранённую копию раздела с текущей сборкой.
 * Удалёнными считаются только страницы этого раздела: core-страницы
 * (`/`, `/theory/`) лежат в той же карте, но принадлежат всем разделам.
 */
export function diffSection(
  section: ManifestSection,
  saved: SavedSection | null | undefined,
  currentAssets?: string[],
  corePages?: ManifestPage[],
): SectionDiff {
  const savedPages = saved?.pages ?? {};
  const currentUrls = new Set(section.pages.map((page) => page.url));
  const prefix = withBase(`/${section.id}/`);
  const added: ManifestPage[] = [];
  const changed: ManifestPage[] = [];
  let unchanged = 0;

  for (const page of section.pages) {
    const savedHash = savedPages[page.url];

    if (!savedHash) {
      added.push(page);
    } else if (savedHash !== page.hash) {
      changed.push(page);
    } else {
      unchanged += 1;
    }
  }

  const removed = Object.keys(savedPages).filter(
    (url) => url.startsWith(prefix) && !currentUrls.has(url),
  );

  const assetsChanged = Boolean(
    currentAssets &&
      saved?.assetUrls &&
      (currentAssets.length !== saved.assetUrls.length ||
        currentAssets.some((url) => !saved.assetUrls?.includes(url))),
  );

  const coreChanged = Boolean(
    saved &&
      corePages?.some((page) => saved.pages[page.url] !== page.hash),
  );

  return {
    added,
    changed,
    removed,
    unchanged,
    assetsChanged,
    coreChanged,
    hasChanges:
      added.length > 0 ||
      changed.length > 0 ||
      removed.length > 0 ||
      assetsChanged ||
      coreChanged,
  };
}

export function getSectionUpdates(
  manifest: OfflineManifest,
  meta: OfflineMetaRecord | null | undefined,
): SectionUpdates {
  const updates: SectionUpdates = {};
  const assetUrls = manifest.assets.map((asset) => asset.url);

  for (const section of manifest.sections) {
    const saved = meta?.sections?.[section.id] ?? null;
    if (!saved) continue;

    updates[section.id] = {
      sectionId: section.id,
      ...diffSection(section, saved, assetUrls, manifest.core),
    };
  }

  return updates;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 КБ";

  if (bytes < 1024) return `${Math.round(bytes)} Б`;

  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} КБ`;
  }

  const megabytes = bytes / (1024 * 1024);
  return `${megabytes.toFixed(1).replace(".", ",")} МБ`;
}

/** Текст для кнопки обновления: «+1 статья, 2 изменены». */
export function describeDiff(diff: SectionDiff): string {
  const parts: string[] = [];

  if (diff.added.length > 0) {
    parts.push(`+${diff.added.length} ${pluralArticles(diff.added.length)}`);
  }
  if (diff.changed.length > 0) {
    parts.push(
      `${diff.changed.length} ${diff.changed.length === 1 ? "изменена" : "изменены"}`,
    );
  }
  if (diff.removed.length > 0) {
    parts.push(`−${diff.removed.length} ${pluralArticles(diff.removed.length)}`);
  }

  return parts.join(", ");
}

function pluralArticles(count: number): string {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;

  if (mod10 === 1 && mod100 !== 11) return "статья";
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return "статьи";
  return "статей";
}
