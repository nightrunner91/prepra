import { defineMiddleware } from "astro:middleware";
import { getAuth } from "./lib/auth";

const SECURITY_HEADERS: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Frame-Options": "DENY",
};

const PRIVATE_PATHS = ["/login", "/register", "/account"];

function isPrivatePath(pathname: string): boolean {
  return pathname.startsWith("/api/") || PRIVATE_PATHS.includes(pathname);
}

/**
 * Сессия нужна только страницам аккаунта и API. Контентные страницы
 * пререндерены и не должны ходить в базу: AuthMenu спрашивает сессию
 * на клиенте.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  context.locals.user = null;
  context.locals.session = null;

  const pathname = context.url.pathname;
  const needsSession =
    !context.isPrerendered &&
    !pathname.startsWith("/api/auth/") &&
    isPrivatePath(pathname);

  if (needsSession) {
    try {
      const result = await getAuth().api.getSession({
        headers: context.request.headers,
      });
      if (result) {
        context.locals.user = result.user;
        context.locals.session = result.session;
      }
    } catch (error) {
      // База недоступна: страница должна открыться анонимно.
      console.error(
        "[auth] session lookup failed:",
        error instanceof Error ? error.message : "unknown error",
      );
    }
  }

  const response = await next();

  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    if (!response.headers.has(name)) response.headers.set(name, value);
  }

  if (isPrivatePath(pathname)) {
    response.headers.set("Cache-Control", "no-store");
  }

  return response;
});
