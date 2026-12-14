import { describe, expect, it } from 'vitest';

import { createAppearanceSettingsHandler } from '../src/server/handler.js';
import { memorySettingsStore } from '../src/server/stores.js';

describe('createAppearanceSettingsHandler', () => {
  it('saves the whole document on POST and reads it back on GET', async () => {
    const store = memorySettingsStore();
    const handler = createAppearanceSettingsHandler({ store });

    const body = { schemaVersion: 1, appearance: { colorMode: 'dark' }, navigation: {} };
    const saved = await handler(
      new Request('https://example.test/settings', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );
    expect(saved.status).toBe(200);

    const read = await handler(new Request('https://example.test/settings'));
    expect(read.status).toBe(200);
    expect(await read.json()).toEqual(body);
  });

  it('rejects invalid JSON and unsupported methods', async () => {
    const handler = createAppearanceSettingsHandler({ store: memorySettingsStore() });

    const bad = await handler(
      new Request('https://example.test/settings', { method: 'POST', body: '{' }),
    );
    expect(bad.status).toBe(400);

    const del = await handler(
      new Request('https://example.test/settings', { method: 'DELETE' }),
    );
    expect(del.status).toBe(405);
  });

  it('honors authorize', async () => {
    const handler = createAppearanceSettingsHandler({
      store: memorySettingsStore(),
      authorize: () => false,
    });
    const response = await handler(new Request('https://example.test/settings'));
    expect(response.status).toBe(401);
  });
});
