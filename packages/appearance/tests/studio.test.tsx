// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { resetAppearanceSettings } from '../src/apply.js';
import { AppearanceStudio } from '../src/react/AppearanceStudio.js';

afterEach(() => {
  cleanup();
  resetAppearanceSettings();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('AppearanceStudio', () => {
  it('posts the whole document to the save endpoint', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const onSaved = vi.fn();
    render(<AppearanceStudio endpoint="/api/general-app/appearance" onSaved={onSaved} />);
    await userEvent.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('/api/general-app/appearance');
    expect(init.method).toBe('POST');
    expect(onSaved).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(init.body));
    expect(body.schemaVersion).toBe(1);
    expect(body.appearance.colorMode).toBe('system');
    expect(typeof body.navigation).toBe('object');
  });

  it('applies an appearance preset and marks custom after a manual edit', async () => {
    const onChange = vi.fn();
    render(<AppearanceStudio onChange={onChange} />);

    await userEvent.click(screen.getByRole('button', { name: '深色专注' }));
    const presetDoc = onChange.mock.calls.at(-1)?.[0];
    expect(presetDoc.appearance.colorMode).toBe('dark');
    expect(presetDoc.appearance.theme).toBe('ning-ye');
    expect(presetDoc.meta.presetId).toBe('a3-focus');

    await userEvent.click(screen.getByRole('button', { name: '浅色' }));
    const edited = onChange.mock.calls.at(-1)?.[0];
    expect(edited.appearance.colorMode).toBe('light');
    expect(edited.meta.presetId).toBe('custom');
  });

  it('keeps edits and reports an error when saving fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('nope', { status: 500 })),
    );

    const onError = vi.fn();
    render(<AppearanceStudio endpoint="/api/x" onError={onError} />);
    await userEvent.click(screen.getByRole('button', { name: '深色' }));
    await userEvent.click(screen.getByRole('button', { name: '保存' }));

    await screen.findByText('保存失败');
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: '深色' }).getAttribute('aria-pressed')).toBe('true');
  });
});
