import type { APIRoute } from "astro";
import { z } from "zod";
import { getAuth } from "../../../lib/auth";
import { hasDatabaseUrl } from "../../../lib/db/client";
import { isSameOrigin, jsonResponse } from "../../../lib/http";

export const prerender = false;

const setPasswordSchema = z.object({
  action: z.literal("set-password"),
  newPassword: z.string().min(10).max(128),
});

export const POST: APIRoute = async ({ request, locals }) => {
  if (!isSameOrigin(request)) {
    return jsonResponse({ error: "forbidden" }, 403);
  }

  if (!locals.user) {
    return jsonResponse({ error: "unauthorized" }, 401);
  }

  if (!hasDatabaseUrl()) {
    return jsonResponse({ error: "unavailable" }, 503);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: "invalid-json" }, 400);
  }

  const parsed = setPasswordSchema.safeParse(body);
  if (!parsed.success) {
    return jsonResponse({ error: "invalid-body" }, 400);
  }

  try {
    await getAuth().api.setPassword({
      body: { newPassword: parsed.data.newPassword },
      headers: request.headers,
    });
    return jsonResponse({ ok: true });
  } catch (error) {
    const code =
      error && typeof error === "object" && "body" in error
        ? (error as { body?: { code?: string } }).body?.code
        : undefined;
    console.error("[account] setPassword failed:", code ?? "unknown");
    return jsonResponse({ error: code ?? "failed" }, 400);
  }
};
