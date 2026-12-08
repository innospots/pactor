// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import type { ComponentType } from 'react';

import { afterEach, describe, expect, it, vi } from 'vitest';

const captured = vi.hoisted(() => ({ props: null as Record<string, unknown> | null }));
const pushMock = vi.hoisted(() => vi.fn());

vi.mock('pactor-app', () => ({
  SitemapApp: (props: Record<string, unknown>) => {
    captured.props = props;
    return null;
  },
  createHttpHooks: () => ({ tag: 'default-http' }),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => '/pactor-app-risk-analysis',
  useSearchParams: () => new URLSearchParams('tab=a'),
  useRouter: () => ({ push: pushMock }),
}));

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

// blocks 的 Login 实现与本包注册逻辑无关，桩掉避免拉起整条组件依赖链
vi.mock('@pactor-app/blocks', () => ({
  Login: () => null,
}));

import { PactorShellHost } from '../src/client/PactorShellHost.js';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(cleanup);

const Panel: ComponentType<unknown> = () => null;

describe('PactorShellHost', () => {
  it('默认端点、模块扩展合并与 SkinSwitcher 注册', () => {
    render(<PactorShellHost extensions={{ m1: { components: { Panel } } }} />);
    const props = captured.props!;
    expect(props.sources).toEqual(['/api/runtime/bootstrap']);
    expect((props.pageEndpoint as (id: string) => string)('m1:home')).toBe(
      '/api/runtime/pages/m1%3Ahome',
    );
    expect(props.pathname).toBe('/pactor-app-risk-analysis');
    expect(props.query).toEqual({ tab: 'a' });
    const components = props.components as Record<string, unknown>;
    expect(components.Panel).toBe(Panel);
    expect(components['m1/Panel']).toBe(Panel);
    expect(components.SkinSwitcher).toBeTypeOf('function');
    expect(props.httpAdapter).toEqual({ tag: 'default-http' });
  });

  it('skinSwitcher=false 时不注册 DSL 皮肤组件', () => {
    render(<PactorShellHost extensions={{}} skinSwitcher={false} />);
    const components = captured.props!.components as Record<string, unknown>;
    expect('SkinSwitcher' in components).toBe(false);
  });

  it('navigate 走宿主 router.push；端点可覆盖', () => {
    render(
      <PactorShellHost
        extensions={{}}
        sitemapSource="/api/custom/sitemap"
        pageEndpoint={(id) => `/api/custom/${id}`}
      />,
    );
    const props = captured.props!;
    expect(props.sources).toEqual(['/api/custom/sitemap']);
    expect((props.pageEndpoint as (id: string) => string)('m1:home')).toBe('/api/custom/m1:home');
    (props.navigate as (to: string) => void)('/m1');
    expect(pushMock).toHaveBeenCalledWith('/m1');
  });

  it('内建注册 NavigationShell / SkinGallery / Login（默认站点布局与页面依赖）', () => {
    render(<PactorShellHost extensions={{}} />);
    const components = captured.props!.components as Record<string, unknown>;
    expect(components.NavigationShell).toBeTypeOf('function');
    expect(components.SkinGallery).toBeTypeOf('function');
    expect(components.Login).toBeTypeOf('function');
    // UserMenu 覆盖 UI kit 同名注册：叠加外壳默认配置与外观模式同步
    expect(components.UserMenu).toBeTypeOf('function');
  });

  it('宿主 components 同名覆盖内建注册', () => {
    render(
      <PactorShellHost extensions={{}} components={{ NavigationShell: Panel }} />,
    );
    const components = captured.props!.components as Record<string, unknown>;
    expect(components.NavigationShell).toBe(Panel);
    expect(components.SkinGallery).toBeTypeOf('function');
  });

  it('fallbacks 映射到 SitemapApp 的 loading / renderError / renderNotFound', () => {
    const VisiblePanel = ({ text }: { text?: string }) => <div>panel:{text}</div>;
    render(
      <PactorShellHost
        extensions={{}}
        components={{ Panel: VisiblePanel }}
        fallbacks={{
          loading: <div>加载中…</div>,
          error: <div>加载失败</div>,
          notFound: { type: 'Panel', props: { text: '没找到' } } as never,
        }}
      />,
    );
    const props = captured.props!;
    expect(props.loading).toBeTruthy();
    expect(props.renderError).toBeTypeOf('function');
    expect(props.renderNotFound).toBeTypeOf('function');
    // DSL 节点经静态渲染为已注册组件
    const node = (props.renderNotFound as () => React.ReactNode)();
    const { container } = render(<>{node}</>);
    expect(container.textContent).toBe('panel:没找到');
  });

  it('未提供 fallbacks：loading 缺省内置品牌加载态，error/notFound 不传', () => {
    render(<PactorShellHost extensions={{}} />);
    const props = captured.props!;
    const { container } = render(<>{props.loading as React.ReactNode}</>);
    expect(container.querySelector('.pactor-shell-loading')).toBeTruthy();
    expect(container.textContent).toContain('加载中');
    expect(props.renderError).toBeUndefined();
    expect(props.renderNotFound).toBeUndefined();
  });

  it('fallbacks.loading 覆盖内置加载态', () => {
    render(
      <PactorShellHost extensions={{}} fallbacks={{ loading: <div>自定义加载</div> }} />,
    );
    const { container } = render(<>{captured.props!.loading as React.ReactNode}</>);
    expect(container.textContent).toBe('自定义加载');
    expect(container.querySelector('.pactor-shell-loading')).toBeNull();
  });

  it('模块文案按 locale 合并后交给 SitemapApp，宿主 messages 覆盖模块文案', () => {
    const extensions = {
      m1: {
        messages: {
          'zh-CN': { 'common.enabled': '启用', 'm1.title': '模块一' },
          'en-US': { 'common.enabled': 'Enabled', 'm1.title': 'Module one' },
        },
      },
      m2: { messages: { 'zh-CN': { 'm2.title': '模块二' } } },
    };

    render(
      <PactorShellHost
        extensions={extensions}
        locale="en-US"
        defaultLocale="zh-CN"
      />,
    );
    expect(captured.props!.locale).toBe('en-US');
    expect(captured.props!.messages).toEqual({
      'common.enabled': 'Enabled',
      'm1.title': 'Module one',
      'm2.title': '模块二',
    });

    render(
      <PactorShellHost
        extensions={extensions}
        locale="zh-CN"
        messages={{ 'm1.title': '宿主覆盖' }}
      />,
    );
    const messages = captured.props!.messages as Record<string, string>;
    expect(messages['m1.title']).toBe('宿主覆盖');
    expect(messages['m2.title']).toBe('模块二');
  });
});
