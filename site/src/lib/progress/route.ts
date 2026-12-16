import { hasDatabaseUrl } from "../db/client";
import { isSameOrigin, jsonResponse } from "../http";

export type ParsedJson =
  | { ok: true; value: unknown }
  | { ok: false; response: Response };

export async function parseJson(request: Request): Promise<ParsedJson> {
  try {
    return { ok: true, value: await request.json() };
  } catch {
    return { ok: false, response: jsonResponse({ error: "invalid-json" }, 400) };
  }
}

export function guardMutation(
  request: Request,
  user: { id?: string } | null | undefined,
): Response | null {
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: "forbidden" }, 403);
  }
  if (!user?.id) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }
  if (!hasDatabaseUrl()) {
    return jsonResponse({ error: "unavailable" }, 503);
  }
  return null;
}

export function guardRead(
  user: { id?: string } | null | undefined,
): Response | null {
  if (!user?.id) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }
  if (!hasDatabaseUrl()) {
    return jsonResponse({ error: "unavailable" }, 503);
  }
  return null;
}
