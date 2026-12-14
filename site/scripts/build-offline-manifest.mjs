import { createHash } from "node:crypto";
import { readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Пост-обработка манифеста офлайна.
 *
 * Astro отдаёт каркас со списком страниц, но не знает их финальные хэши,
 * размеры и полный набор ассетов. Этот скрипт читает готовый dist/client,
 * считает SHA-256 HTML, собирает используемые /_astro и /images файлы,
 * дописывает buildId и перезаписывает offline-manifest.json.
 */

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const clientDir = path.join(root, "dist/client");
const manifestFile = path.join(clientDir, "offline-manifest.json");

const FONT_EXTENSIONS = new Set([".woff", ".woff2", ".ttf", ".otf", ".eot"]);
const ASSET_EXTENSIONS = new Set([
  ".css",
  ".js",
  ".mjs",
  ".json",
  ".woff2",
  ".png",
  ".jpg",
  ".jpeg",
  ".gif",
  ".webp",
  ".avif",
  ".svg",
  ".ico",
]);

let basePath = "/";

function configureBase(manifest) {
  const root = manifest.core?.[0]?.url;
  if (!root) return;

  const pathname = new URL(root, "https://prepra.local").pathname;
  basePath = pathname.endsWith("/") ? pathname : `${pathname}/`;
}

/** Манифест хранит URL с BASE_URL, а dist/client — без него. */
function stripBaseFromPath(urlPath) {
  if (basePath === "/") return urlPath;
  if (urlPath === basePath) return "/";
  if (urlPath.startsWith(basePath)) {
    return `/${urlPath.slice(basePath.length)}`;
  }
  return urlPath;
}

function log(message) {
  console.log(`[offline-manifest] ${message}`);
}

function sha256(value) {
  return createHash("sha256").update(value).digest("hex");
}

function normalizeUrl(raw) {
  if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) return null;
  if (raw.startsWith("//")) return null;
  if (/^[a-z]+:/i.test(raw)) return null;

  const url = new URL(raw, "https://prepra.local");
  if (!url.pathname.startsWith("/")) return null;

  return {
    pathname: decodeURIComponent(url.pathname),
    hash: url.hash,
  };
}

function fileCandidates(urlPath) {
  const relative = urlPath.replace(/^\/+/, "");

  if (urlPath.endsWith("/")) {
    return [path.join(clientDir, relative, "index.html")];
  }

  return [
    path.join(clientDir, relative, "index.html"),
    path.join(clientDir, `${relative}.html`),
    path.join(clientDir, relative),
  ];
}

async function findFile(urlPath) {
  for (const candidate of fileCandidates(urlPath)) {
    try {
      const info = await stat(candidate);
      if (info.isFile()) return candidate;
    } catch {
      // Пробуем следующий вариант.
    }
  }

  return null;
}

function isPagePath(urlPath) {
  return urlPath === "/" || urlPath.endsWith("/");
}

function isAssetPath(urlPath) {
  const extension = path.extname(urlPath).toLowerCase();
  if (!ASSET_EXTENSIONS.has(extension)) return false;
  if (FONT_EXTENSIONS.has(extension) && extension !== ".woff2") return false;
  if (/\/Phosphor\..*\.svg$/i.test(urlPath)) return false;
  return true;
}

function extractHtmlReferences(html) {
  const references = new Set();

  for (const match of html.matchAll(
    /(?:href|src|poster|component-url|renderer-url|before-hydration-url)=["']([^"']+)["']/gi,
  )) {
    references.add(match[1]);
  }

  for (const match of html.matchAll(/srcset=["']([^"']+)["']/gi)) {
    for (const part of match[1].split(",")) {
      references.add(part.trim().split(/\s+/)[0]);
    }
  }

  return [...references];
}

function extractCssReferences(css) {
  const references = new Set();

  for (const match of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/gi)) {
    references.add(match[1]);
  }

  for (const match of css.matchAll(/@import\s+(?:url\(\s*)?['"]?([^'")\s]+)/gi)) {
    references.add(match[1]);
  }

  return [...references];
}

function extractJsReferences(js) {
  const references = new Set();

  for (const match of js.matchAll(
    /(?:from\s*|import\s*\(\s*|import\s*)["']([^"']+)["']/g,
  )) {
    references.add(match[1]);
  }

  return [...references];
}

function resolveAssetUrl(raw, fromUrl) {
  if (!raw || raw.startsWith("data:") || raw.startsWith("blob:")) return null;

  try {
    const resolved = new URL(raw, new URL(fromUrl, "https://prepra.local"));
    if (resolved.origin !== "https://prepra.local") return null;
    return decodeURIComponent(resolved.pathname);
  } catch {
    return null;
  }
}

async function main() {
  let manifest;

  try {
    manifest = JSON.parse(await readFile(manifestFile, "utf8"));
  } catch (error) {
    throw new Error(
      `Не найден ${manifestFile}. Сначала выполните astro build. ${
        error instanceof Error ? error.message : ""
      }`,
    );
  }

  configureBase(manifest);

  const pages = [
    ...manifest.core,
    ...manifest.sections.flatMap((section) => section.pages),
  ];

  const seenPages = new Set();
  const htmlByUrl = new Map();

  for (const page of pages) {
    if (seenPages.has(page.url)) continue;
    seenPages.add(page.url);

    const file = await findFile(
      stripBaseFromPath(new URL(page.url, "https://prepra.local").pathname),
    );
    if (!file) {
      throw new Error(`Страница из манифеста не найдена в dist: ${page.url}`);
    }

    const html = await readFile(file);
    page.hash = sha256(html);
    page.size = html.byteLength;
    htmlByUrl.set(page.url, html.toString("utf8"));
  }

  for (const section of manifest.sections) {
    section.bytes = section.pages.reduce((sum, page) => sum + page.size, 0);
  }

  const assetUrls = new Set();

  for (const [pageUrl, html] of htmlByUrl) {
    for (const raw of extractHtmlReferences(html)) {
      const resolved = resolveAssetUrl(raw, pageUrl);
      if (!resolved || isPagePath(resolved) || !isAssetPath(resolved)) continue;
      assetUrls.add(resolved);
    }
  }

  // Проходим по графу ассетов: JS-чанки импортируют другие чанки,
  // CSS — шрифты и картинки. Без этого офлайн-страница откроется,
  // но React-острова не загрузят свои зависимости.
  const queue = [...assetUrls];
  const seen = new Set();

  while (queue.length > 0) {
    const url = queue.shift();
    if (!url || seen.has(url)) continue;
    seen.add(url);

    const file = await findFile(stripBaseFromPath(url));
    if (!file) continue;

    const extension = path.extname(url).toLowerCase();
    if (extension !== ".css" && extension !== ".js" && extension !== ".mjs") {
      continue;
    }

    const source = await readFile(file, "utf8");
    const references =
      extension === ".css"
        ? extractCssReferences(source)
        : extractJsReferences(source);

    for (const raw of references) {
      const resolved = resolveAssetUrl(raw, url);
      if (!resolved || !isAssetPath(resolved) || seen.has(resolved)) continue;
      assetUrls.add(resolved);
      queue.push(resolved);
    }
  }

  const assets = [];
  let sharedBytes = 0;

  for (const url of [...assetUrls].sort()) {
    const file = await findFile(stripBaseFromPath(url));
    if (!file) {
      log(`ассет из HTML не найден, пропущен: ${url}`);
      continue;
    }

    const info = await stat(file);
    assets.push({ url, size: info.size });
    sharedBytes += info.size;
  }

  const buildId = sha256(
    [
      ...[...seenPages]
        .sort()
        .map((url) => {
          const page = pages.find((item) => item.url === url);
          return `${url}:${page?.hash ?? ""}`;
        }),
      ...assets.map((asset) => `asset:${asset.url}`),
    ].join("\n"),
  );

  manifest.buildId = buildId;
  manifest.generatedAt = new Date().toISOString();
  manifest.assets = assets;
  manifest.sharedBytes = sharedBytes;

  await writeFile(manifestFile, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");

  log(
    `готово: ${manifest.sections.length} разделов, ${seenPages.size} страниц, ${assets.length} ассетов, buildId ${buildId.slice(0, 12)}`,
  );
}

main().catch((error) => {
  console.error(`[offline-manifest] ${error.message}`);
  process.exitCode = 1;
});
