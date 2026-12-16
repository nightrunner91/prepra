import type { APIRoute } from "astro";
import { jsonResponse } from "../../../lib/http";
import { guardMutation, parseJson } from "../../../lib/progress/route";
import {
  practiceBodySchema,
  practiceDeleteBodySchema,
} from "../../../lib/progress/schemas";
import {
  deletePracticeTask,
  upsertPracticeTask,
} from "../../../lib/progress/store";

export const prerender = false;

export const PUT: APIRoute = async ({ request, locals }) => {
  const denied = guardMutation(request, locals.user);
  if (denied) return denied;

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) return parsedJson.response;

  const parsed = practiceBodySchema.safeParse(parsedJson.value);
  if (!parsed.success) return jsonResponse({ error: "invalid-body" }, 400);

  try {
    await upsertPracticeTask(locals.user!.id, parsed.data.taskId, {
      status: parsed.data.status,
      attempts: parsed.data.attempts,
      lastAt: parsed.data.lastAt,
    });
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error(
      "[progress] practice failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return jsonResponse({ error: "failed" }, 500);
  }
};

export const DELETE: APIRoute = async ({ request, locals }) => {
  const denied = guardMutation(request, locals.user);
  if (denied) return denied;

  const parsedJson = await parseJson(request);
  if (!parsedJson.ok) return parsedJson.response;

  const parsed = practiceDeleteBodySchema.safeParse(parsedJson.value);
  if (!parsed.success) return jsonResponse({ error: "invalid-body" }, 400);

  try {
    await deletePracticeTask(
      locals.user!.id,
      parsed.data.all ? undefined : parsed.data.taskId,
    );
    return jsonResponse({ ok: true });
  } catch (error) {
    console.error(
      "[progress] practice delete failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return jsonResponse({ error: "failed" }, 500);
  }
};
