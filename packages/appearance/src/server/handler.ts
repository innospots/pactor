export interface AppearanceSettingsStore {
  read(): Promise<unknown | null>;
  write(value: unknown): Promise<void>;
}

export interface AppearanceSettingsHandlerOptions {
  store: AppearanceSettingsStore;
  /** 宿主自定义鉴权；返回 false 时响应 401 */
  authorize?: (request: Request) => boolean | Promise<boolean>;
}

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' } as const;

function json(status: number, body: unknown, headers: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...JSON_HEADERS, ...headers },
  });
}

/**
 * 框架无关的设置接口：GET 返回整份文档，POST/PUT 整份覆盖。
 * 不内建用户 / 租户模型，需要区分时由 authorize + 不同 store 实例决定。
 */
export function createAppearanceSettingsHandler(
  options: AppearanceSettingsHandlerOptions,
): (request: Request) => Promise<Response> {
  let writeChain: Promise<void> = Promise.resolve();

  return async function handler(request: Request): Promise<Response> {
    if (options.authorize && !(await options.authorize(request))) {
      return json(401, { error: 'unauthorized' });
    }

    const method = request.method.toUpperCase();

    if (method === 'GET' || method === 'HEAD') {
      const value = await options.store.read();
      return json(200, value ?? null, { 'cache-control': 'no-store' });
    }

    if (method === 'POST' || method === 'PUT') {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return json(400, { error: 'invalid json' });
      }
      writeChain = writeChain.then(() => options.store.write(body));
      await writeChain;
      return json(200, { ok: true });
    }

    return json(405, { error: 'method not allowed' }, { allow: 'GET, HEAD, POST, PUT' });
  };
}
