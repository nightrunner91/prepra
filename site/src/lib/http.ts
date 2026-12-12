/**
 * Мутирующие запросы принимаем только с того же origin. Better Auth
 * проверяет Origin на /api/auth/*, но собственные роуты должны делать
 * это сами.
 */
export function isSameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return false;

  const allowed = new Set<string>([new URL(request.url).origin]);
  const configured = process.env.BETTER_AUTH_URL;
  if (configured) {
    try {
      allowed.add(new URL(configured).origin);
    } catch {
      // Некорректная переменная не должна ломать запрос.
    }
  }

  return allowed.has(origin);
}

export function jsonResponse(
  body: unknown,
  status = 200,
  headers: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}
