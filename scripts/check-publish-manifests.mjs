#!/usr/bin/env node
/**
 * 发布产物 manifest 守卫。
 *
 * 背景：`workspace:` 是 pnpm 专有协议，只有 `pnpm pack` / `pnpm publish` 会把它
 * 重写成版本号；直接 `npm publish` 会原样保留，消费者安装时无法解析：
 *   - pnpm: ERR_PNPM_WORKSPACE_PKG_NOT_FOUND
 *   - npm:  EUNSUPPORTEDPROTOCOL: Unsupported URL Type "workspace:"
 *
 * 两种模式：
 *   node scripts/check-publish-manifests.mjs
 *     本地：对每个可发布包执行 `pnpm pack`，解包 tarball 内的 package.json，
 *     检查依赖是否残留 `workspace:`。作为 release 发布前的门禁。
 *
 *   node scripts/check-publish-manifests.mjs --registry <url>
 *     远端：检查该 registry 上当前包版本的已发布 manifest（npm view 视图），
 *     用于发布后验证公域 / 私服产物是否干净。
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const DEP_FIELDS = [
  'dependencies',
  'peerDependencies',
  'optionalDependencies',
  'devDependencies',
];

function parseArgs(argv) {
  let registry = null;
  let version = null;
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--registry') {
      registry = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--registry=')) {
      registry = arg.slice('--registry='.length);
    } else if (arg === '--version') {
      version = argv[i + 1];
      i += 1;
    } else if (arg.startsWith('--version=')) {
      version = arg.slice('--version='.length);
    } else if (arg === '--help' || arg === '-h') {
      console.log(
        '用法: node scripts/check-publish-manifests.mjs [--registry <url>] [--version <version>]',
      );
      process.exit(0);
    } else {
      console.error(`未知参数: ${arg}`);
      process.exit(2);
    }
  }
  return { registry, version };
}

function listPublishablePackages() {
  const packageDirs = fs
    .readdirSync(path.join(repoRoot, 'packages'), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => path.join('packages', entry.name));
  packageDirs.push('skills');

  return packageDirs.flatMap((relativeDir) => {
    const manifestPath = path.join(repoRoot, relativeDir, 'package.json');
    if (!fs.existsSync(manifestPath)) return [];
    const pkg = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    if (pkg.private) return [];
    return [
      {
        name: pkg.name,
        version: pkg.version,
        dir: path.join(repoRoot, relativeDir),
      },
    ];
  });
}

function findWorkspaceLeaks(manifest) {
  const leaks = [];
  for (const field of DEP_FIELDS) {
    for (const [dep, range] of Object.entries(manifest[field] ?? {})) {
      if (typeof range === 'string' && range.startsWith('workspace:')) {
        leaks.push({ field, dep, range });
      }
    }
  }
  return leaks;
}

function checkLocal(packages) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'pactor-publish-manifests-'));
  const failures = [];
  try {
    for (const pkg of packages) {
      const outDir = fs.mkdtempSync(path.join(tmpRoot, 'pack-'));
      execFileSync('pnpm', ['pack', '--pack-destination', outDir], {
        cwd: pkg.dir,
        stdio: 'pipe',
      });
      const tarball = fs.readdirSync(outDir).find((file) => file.endsWith('.tgz'));
      if (!tarball) {
        failures.push({ pkg, source: 'pnpm pack 未生成 tarball', leaks: [] });
        continue;
      }
      const raw = execFileSync(
        'tar',
        ['-xzOf', path.join(outDir, tarball), 'package/package.json'],
        { encoding: 'utf8' },
      );
      const leaks = findWorkspaceLeaks(JSON.parse(raw));
      if (leaks.length > 0) {
        failures.push({ pkg, source: tarball, leaks });
      }
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
  return failures;
}

function checkRegistry(packages, registry, versionOverride) {
  const failures = [];
  for (const pkg of packages) {
    const version = versionOverride ?? pkg.version;
    let output;
    try {
      output = execFileSync(
        'npm',
        ['view', `${pkg.name}@${version}`, '--json', '--registry', registry],
        { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
      );
    } catch (error) {
      failures.push({
        pkg,
        version,
        source: `${registry}（读取失败: ${String(error.stderr ?? error.message).split('\n')[0]}）`,
        leaks: [],
      });
      continue;
    }

    const view = JSON.parse(output);
    const manifest = view.versions?.[version] ?? view;
    if (!manifest || manifest.version !== version) {
      failures.push({ pkg, version, source: `${registry}（${version} 不可见）`, leaks: [] });
      continue;
    }

    const leaks = findWorkspaceLeaks(manifest);
    if (leaks.length > 0) {
      failures.push({ pkg, version, source: registry, leaks });
    }
  }
  return failures;
}

const { registry, version } = parseArgs(process.argv.slice(2));
if (version && !registry) {
  console.error('--version 只能与 --registry 一起使用');
  process.exit(2);
}
const packages = listPublishablePackages();
const failures = registry
  ? checkRegistry(packages, registry, version)
  : checkLocal(packages);

if (failures.length > 0) {
  console.error(
    `\n✖ ${failures.length}/${packages.length} 个包的发布 manifest 残留 workspace: 协议\n`,
  );
  for (const failure of failures) {
    console.error(
      `- ${failure.pkg.name}@${failure.version ?? failure.pkg.version}（${failure.source}）`,
    );
    for (const leak of failure.leaks) {
      console.error(`    ${leak.field}.${leak.dep} = ${leak.range}`);
    }
  }
  console.error(
    '\n修复：用 pnpm pack / pnpm publish 打包发布，不要用 npm publish 直接发布包目录。',
  );
  process.exit(1);
}

const target = registry ?? '本地 pnpm pack 产物';
console.log(`✓ ${packages.length} 个包的 manifest 均无 workspace: 协议（${target}）`);
