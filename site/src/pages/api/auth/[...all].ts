import type { APIRoute } from "astro";
import { getAuth } from "../../../lib/auth";

export const prerender = false;

export const ALL: APIRoute = async (context) => {
  const headers = new Headers(context.request.headers);

  // Rate limit считает по IP. За прокси Railway реальный адрес приходит
  // в x-forwarded-for, а Astro.clientAddress уже учитывает его.
  if (context.clientAddress) {
    headers.set("x-forwarded-for", context.clientAddress);
  }

  const request = new Request(context.request, { headers });
  return getAuth().handler(request);
};
