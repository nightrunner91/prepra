import type { APIRoute } from "astro";
import { jsonResponse } from "../../../lib/http";
import { guardRead } from "../../../lib/progress/route";
import { getProgressSnapshot } from "../../../lib/progress/store";

export const prerender = false;

export const GET: APIRoute = async ({ locals }) => {
  const denied = guardRead(locals.user);
  if (denied) return denied;

  try {
    const progress = await getProgressSnapshot(locals.user!.id);
    return jsonResponse(
      {
        exportedAt: new Date().toISOString(),
        user: {
          id: locals.user!.id,
          name: locals.user!.name,
          email: locals.user!.email,
        },
        progress,
      },
      200,
      {
        "Content-Disposition": 'attachment; filename="prepra-progress.json"',
      },
    );
  } catch (error) {
    console.error(
      "[account] export failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return jsonResponse({ error: "failed" }, 500);
  }
};
