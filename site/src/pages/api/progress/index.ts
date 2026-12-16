import type { APIRoute } from "astro";
import { jsonResponse } from "../../../lib/http";
import { guardRead } from "../../../lib/progress/route";
import { getProgressSnapshot } from "../../../lib/progress/store";

export const prerender = false;

export const GET: APIRoute = async ({ locals }) => {
  const denied = guardRead(locals.user);
  if (denied) return denied;

  try {
    const snapshot = await getProgressSnapshot(locals.user!.id);
    return jsonResponse(snapshot);
  } catch (error) {
    console.error(
      "[progress] get failed:",
      error instanceof Error ? error.message : "unknown error",
    );
    return jsonResponse({ error: "failed" }, 500);
  }
};
