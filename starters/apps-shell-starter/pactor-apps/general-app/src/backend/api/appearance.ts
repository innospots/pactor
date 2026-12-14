import { DEFAULT_APPEARANCE_SETTINGS } from "@pactor-app/appearance";
import {
  createAppearanceSettingsHandler,
  memorySettingsStore,
} from "@pactor-app/appearance/server";

import { findUserBySession, SESSION_COOKIE } from "./accounts";
import { corsHeaders, requestCookies } from "./http";

type Store = ReturnType<typeof memorySettingsStore>;
const state = globalThis as typeof globalThis & { starterAppearanceStore?: Store };
state.starterAppearanceStore ??= memorySettingsStore(DEFAULT_APPEARANCE_SETTINGS);

const handler = createAppearanceSettingsHandler({
  store: state.starterAppearanceStore,
  authorize: (request) =>
    !!findUserBySession(requestCookies(request).get(SESSION_COOKIE)),
});

async function withCors(response: Response, request: Request): Promise<Response> {
  const headers = new Headers(response.headers);
  for (const [key, value] of Object.entries(corsHeaders(request))) {
    headers.set(key, value);
  }
  return new Response(response.body, { status: response.status, headers });
}

export async function GET(request: Request) {
  return withCors(await handler(request), request);
}

export async function POST(request: Request) {
  return withCors(await handler(request), request);
}
