import { describe, expect, it } from "vitest";
import {
  describeDiff,
  diffSection,
  formatBytes,
  getSectionUpdates,
  type ManifestSection,
  type OfflineManifest,
} from "../manifest";
import type { OfflineMetaRecord, SavedSection } from "../meta";

function manifestSection(): ManifestSection {
  return {
    id: "javascript",
    label: "JavaScript",
    articleCount: 3,
    bytes: 300,
    pages: [
      { url: "/javascript/", hash: "hub", size: 50 },
      { url: "/javascript/a/", hash: "a", size: 100 },
      { url: "/javascript/b/", hash: "b", size: 100 },
      { url: "/javascript/c/", hash: "c", size: 50 },
    ],
  };
}

function savedSection(
  pages: Record<string, string> = {},
  overrides: Partial<SavedSection> = {},
): SavedSection {
  return {
    sectionId: "javascript",
    label: "JavaScript",
    href: "/javascript/",
    buildId: "old",
    savedAt: 1,
    updatedAt: 1,
    status: "complete",
    pages,
    bytes: 200,
    articleCount: 2,
    ...overrides,
  };
}

function metaWith(section: SavedSection): OfflineMetaRecord {
  return {
    key: "meta:user-1",
    ownerId: "user-1",
    updatedAt: 1,
    sections: { javascript: section },
  };
}

function manifest(section: ManifestSection): OfflineManifest {
  return {
    schema: 1,
    buildId: "new",
    generatedAt: "",
    core: [{ url: "/", hash: "root", size: 10 }],
    sections: [section],
    assets: [],
    sharedBytes: 0,
  };
}

describe("diffSection", () => {
  it("считает все страницы новыми, если копии ещё нет", () => {
    const diff = diffSection(manifestSection(), null);

    expect(diff.added).toHaveLength(4);
    expect(diff.changed).toHaveLength(0);
    expect(diff.removed).toHaveLength(0);
    expect(diff.hasChanges).toBe(true);
  });

  it("не находит изменений при совпадающих хэшах", () => {
    const diff = diffSection(
      manifestSection(),
      savedSection({
        "/javascript/": "hub",
        "/javascript/a/": "a",
        "/javascript/b/": "b",
        "/javascript/c/": "c",
      }),
    );

    expect(diff.hasChanges).toBe(false);
    expect(diff.unchanged).toBe(4);
  });

  it("различает добавленные, изменённые и удалённые страницы", () => {
    const diff = diffSection(
      manifestSection(),
      savedSection({
        "/javascript/": "hub",
        "/javascript/a/": "old-a",
        "/javascript/removed/": "gone",
        "/": "root",
      }),
    );

    expect(diff.added.map((page) => page.url)).toEqual([
      "/javascript/b/",
      "/javascript/c/",
    ]);
    expect(diff.changed.map((page) => page.url)).toEqual(["/javascript/a/"]);
    expect(diff.removed).toEqual(["/javascript/removed/"]);
    expect(diff.hasChanges).toBe(true);
  });

  it("не считает core-страницу удалённой из раздела", () => {
    const diff = diffSection(
      manifestSection(),
      savedSection({ "/javascript/": "hub", "/": "root" }),
    );

    expect(diff.removed).toEqual([]);
  });

  it("замечает смену общих ассетов", () => {
    const saved = savedSection(
      {
        "/javascript/": "hub",
        "/javascript/a/": "a",
        "/javascript/b/": "b",
        "/javascript/c/": "c",
      },
      { assetUrls: ["/_astro/app.old.js"] },
    );

    const diff = diffSection(
      manifestSection(),
      saved,
      ["/_astro/app.new.js"],
    );

    expect(diff.assetsChanged).toBe(true);
    expect(diff.hasChanges).toBe(true);
  });

  it("замечает обновление core-страницы", () => {
    const saved = savedSection({
      "/javascript/": "hub",
      "/javascript/a/": "a",
      "/javascript/b/": "b",
      "/javascript/c/": "c",
      "/": "old-root",
      "/theory/": "theory",
    });

    const diff = diffSection(
      manifestSection(),
      saved,
      [],
      [
        { url: "/", hash: "new-root", size: 1 },
        { url: "/theory/", hash: "theory", size: 1 },
      ],
    );

    expect(diff.coreChanged).toBe(true);
    expect(diff.hasChanges).toBe(true);
  });
});

describe("getSectionUpdates", () => {
  it("возвращает статус только для сохранённых разделов", () => {
    const updates = getSectionUpdates(manifest(manifestSection()), {
      key: "meta:user-1",
      ownerId: "user-1",
      updatedAt: 1,
      sections: { other: savedSection({}, { sectionId: "other" }) },
    });

    expect(updates).toEqual({});
  });

  it("считает diff для сохранённого раздела", () => {
    const updates = getSectionUpdates(
      manifest(manifestSection()),
      metaWith(savedSection({ "/javascript/": "hub" })),
    );

    expect(updates.javascript.added).toHaveLength(3);
  });
});

describe("formatBytes", () => {
  it("переводит байты в читаемый вид", () => {
    expect(formatBytes(0)).toBe("0 КБ");
    expect(formatBytes(512)).toBe("512 Б");
    expect(formatBytes(1536)).toBe("2 КБ");
    expect(formatBytes(2.4 * 1024 * 1024)).toBe("2,4 МБ");
  });
});

describe("describeDiff", () => {
  it("собирает подпись для кнопки", () => {
    expect(
      describeDiff({
        added: [{ url: "/a/", hash: "a", size: 1 }],
        changed: [{ url: "/b/", hash: "b", size: 1 }],
        removed: [],
        unchanged: 0,
        assetsChanged: false,
        coreChanged: false,
        hasChanges: true,
      }),
    ).toBe("+1 статья, 1 изменена");
  });
});
