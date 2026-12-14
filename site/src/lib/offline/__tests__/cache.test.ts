import { describe, expect, it } from "vitest";
import {
  OFFLINE_ASSETS_CACHE,
  pagesCacheName,
  safeUserId,
} from "../cache";

describe("safeUserId", () => {
  it("не ломает имя кэша спецсимволами", () => {
    const safe = safeUserId("user/with space?#%");

    expect(safe).not.toContain("/");
    expect(safe).not.toContain("?");
    expect(safe).not.toContain("#");
    expect(safe).not.toContain(" ");
  });

  it("оставляет обычные идентификаторы читаемыми", () => {
    expect(safeUserId("abc123-_.")).toBe("abc123-_.");
  });

  it("разные пользователи получают разные кэши", () => {
    expect(pagesCacheName("a")).not.toBe(pagesCacheName("b"));
    expect(pagesCacheName("a")).toContain("prepra-offline-pages-v1-");
  });
});

describe("cache names", () => {
  it("ассеты живут в общем кэше", () => {
    expect(OFFLINE_ASSETS_CACHE).toBe("prepra-offline-assets-v1");
  });
});
