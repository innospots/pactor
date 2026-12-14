import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';

import type { AppearanceSettingsStore } from './handler.js';

/** 进程内存储：重启即失效，适合演示与测试。 */
export function memorySettingsStore(initial: unknown = null): AppearanceSettingsStore {
  let value: unknown = initial;
  return {
    async read() {
      return value;
    },
    async write(next) {
      value = next;
    },
  };
}

/** JSON 文件存储：先写临时文件再 rename，避免半截 JSON。 */
export function fileSettingsStore(path: string): AppearanceSettingsStore {
  return {
    async read() {
      try {
        const text = await readFile(path, 'utf8');
        return text.trim() ? JSON.parse(text) : null;
      } catch (error) {
        if ((error as { code?: string }).code === 'ENOENT') return null;
        throw error;
      }
    },
    async write(next) {
      await mkdir(dirname(path), { recursive: true });
      const temp = `${path}.${process.pid}.tmp`;
      await writeFile(temp, JSON.stringify(next, null, 2), 'utf8');
      await rename(temp, path);
    },
  };
}
