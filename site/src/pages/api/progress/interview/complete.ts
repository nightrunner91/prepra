import type { APIRoute } from "astro";
import { jsonResponse } from "../../../../lib/http";
import { guardMutation, parseJson } from "../../../../lib/progress/route";
import { interviewCompleteBodySchema } from "../../../../lib/progress/schemas";
import { completeInterview } from "../../../../lib/progress/store";

export const prerender = false;

export const POST: APIRoute = async ({ request, locals }) => {
  const denied = guardMutation(request, locals.user);
  if (denied) return denied;

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) return parsedJson.response;

  const parsed = interviewCompleteBodySchema.safeParse(parsedJson.value);
  if (!parsed.success) return jsonResponse({ error: "invalid-body" }, 400);

  try {
    await completeInterview(locals.user!.id, parsed.data.entry);
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error(
      "[progress] interview complete failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return jsonResponse({ error: "failed" }, 500);
  }
};
