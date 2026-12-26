import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import '../scripts/verify-package.mjs';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('manifest is publishable and points every DSH entry at a real file', async () => {
  assert.equal(pkg.name, 'dsh-sidebar-more-drawer');
  assert.equal(pkg.private, undefined);
  assert.equal(pkg.version, '1.0.0');
  assert.equal(pkg.license, 'MIT');
  assert.equal(pkg.dsh.bundle.patch, './cordis.patch.yml');
  assert.equal(pkg.dsh.client.platform, 'web');
  assert.deepEqual(pkg.dsh.client.inject, ['@deepseek-ai/dsh-client-ui-sidebar']);
  assert.equal(pkg.exports['.'], './index.js');
  assert.equal(pkg.exports['./client'], './client.js');
  assert.ok(pkg.files.includes('client.js'));
  assert.ok(pkg.files.includes('cordis.patch.yml'));
  assert.ok(pkg.files.includes('assets/'));

  const host = await import('../index.js');
  assert.equal(typeof host.apply, 'function');
  assert.equal(host.apply(), undefined);
});

test('repository metadata points at the canonical GitHub repository', () => {
  assert.equal(
    pkg.repository.url,
    'git+https://github.com/nicoting888/dsh-sidebar-more-drawer.git',
  );
  assert.equal(pkg.bugs.url, 'https://github.com/nicoting888/dsh-sidebar-more-drawer/issues');
  assert.ok(pkg.homepage.startsWith('https://github.com/nicoting888/dsh-sidebar-more-drawer'));
  assert.equal(pkg.publishConfig.registry, 'https://registry.npmjs.org/');
  assert.equal(pkg.publishConfig.access, 'public');
});

test('declares a DSH compatibility range that includes the tested sidebar version', () => {
  assert.equal(pkg.engines.dsh, '>=0.3.0-rc.5 <0.5.0-0');
  assert.equal(pkg.dsh.engines.dsh, pkg.engines.dsh);
  assert.match(pkg.engines.node, />=18/);
});

test('prepack verification module loads and passes', () => {
  assert.equal(pkg.scripts.prepack, 'node scripts/verify-package.mjs');
});

test('both READMEs document installation, behavior, compatibility and privacy', () => {
  for (const [name, markers] of [
    ['README.md', ['dsh plugin add dsh-sidebar-more-drawer@1.0.0', '## Compatibility', '## How it works', 'No files are modified', 'MIT']],
    ['README.zh-CN.md', ['dsh plugin add dsh-sidebar-more-drawer@1.0.0', '## 兼容性', '## 工作原理', '不读写文件', 'MIT']],
  ]) {
    const text = readFileSync(new URL(`../${name}`, import.meta.url), 'utf8');
    for (const marker of markers) assert.ok(text.includes(marker), `${name} is missing ${marker}`);
  }
});
