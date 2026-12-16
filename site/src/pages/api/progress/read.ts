import type { APIRoute } from "astro";
import { jsonResponse } from "../../../lib/http";
import { guardMutation, parseJson } from "../../../lib/progress/route";
import { readBodySchema } from "../../../lib/progress/schemas";
import { setArticleRead } from "../../../lib/progress/store";

export const prerender = false;

export const PUT: APIRoute = async ({ request, locals }) => {
  const denied = guardMutation(request, locals.user);
  if (denied) return denied;

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) return parsedJson.response;

  const parsed = readBodySchema.safeParse(parsedJson.value);
  if (!parsed.success) return jsonResponse({ error: "invalid-body" }, 400);

  try {
    await setArticleRead(
      locals.user!.id,
      parsed.data.articleId,
      parsed.data.isRead,
    );
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error(
      "[progress] read failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return jsonResponse({ error: "failed" }, 500);
  }
};
