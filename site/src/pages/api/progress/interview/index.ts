import type { APIRoute } from "astro";
import { jsonResponse } from "../../../../lib/http";
import { guardMutation, parseJson } from "../../../../lib/progress/route";
import { interviewBodySchema } from "../../../../lib/progress/schemas";
import { saveActiveInterview } from "../../../../lib/progress/store";

export const prerender = false;

export const PUT: APIRoute = async ({ request, locals }) => {
  const denied = guardMutation(request, locals.user);
  if (denied) return denied;

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) return parsedJson.response;

  const parsed = interviewBodySchema.safeParse(parsedJson.value);
  if (!parsed.success) return jsonResponse({ error: "invalid-body" }, 400);

  try {
    await saveActiveInterview(locals.user!.id, parsed.data.active);
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error(
      "[progress] interview failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return jsonResponse({ error: "failed" }, 500);
  }
};
