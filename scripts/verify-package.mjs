import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = path => readFileSync(join(root, path), 'utf8');
const exists = path => existsSync(join(root, path));
const pkg = JSON.parse(read('package.json'));

assert.equal(typeof pkg.name, 'string');
assert.match(pkg.name, /^[a-z0-9][a-z0-9._-]*$/);
assert.equal(pkg.private, undefined, 'package must be publishable, not private');
assert.match(pkg.version, /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/);
assert.ok(pkg.description && pkg.description.endsWith('.'));
assert.equal(pkg.license, 'MIT');
assert.equal(pkg.author, 'nicoting888');
assert.equal(
  pkg.repository?.url,
  'git+https://github.com/nicoting888/dsh-sidebar-more-drawer.git',
);
assert.ok(pkg.homepage.startsWith('https://github.com/nicoting888/dsh-sidebar-more-drawer'));
assert.ok(pkg.keywords.includes('dsh-plugin'));
assert.equal(pkg.dsh?.client?.platform, 'web');
assert.equal(pkg.dsh?.bundle?.patch, './cordis.patch.yml');
assert.ok(pkg.exports['.'], 'host export missing');
assert.ok(pkg.exports['./client'], 'client export missing');
assert.equal(pkg.exports['./client'], './client.js');
assert.equal(pkg.exports['./icon'], './assets/icon.svg');
assert.equal(pkg.icon, './assets/icon.svg');
assert.ok(pkg.publishConfig === undefined || pkg.publishConfig.registry === 'https://registry.npmjs.org/');

for (const file of [
  'index.js',
  'client.js',
  'cordis.patch.yml',
  'README.md',
  'README.zh-CN.md',
  'CHANGELOG.md',
  'LICENSE',
  'assets/icon.svg',
  'assets/icon-180.png',
  'assets/icon-512.png',
  'assets/icon-96.png',
]) {
  assert.ok(exists(file), `required file missing: ${file}`);
}

for (const entry of pkg.files) {
  assert.ok(exists(entry.replace(/\/$/, '')), `files list points at a missing path: ${entry}`);
}

const patch = read(pkg.dsh.bundle.patch.replace(/^\.\//, ''));
assert.match(patch, new RegExp(`name:\\s*['"]?${pkg.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"]?`));
assert.match(patch, /id:\s*dsh-sidebar-more-drawer/);
assert.ok(exists(pkg.exports['.'].replace(/^\.\//, '')), 'host entry missing');
assert.ok(exists(pkg.exports['./client'].replace(/^\.\//, '')), 'client entry missing');

const client = read('client.js');
assert.ok(client.includes(`id: '${pkg.name}'`), 'client module id must match the package name');
assert.ok(client.includes('window.__ModuleLoader__.load('), 'client must register with DSH ModuleLoader');
assert.ok(!client.includes('@local/sidebar-plugin-drawer'), 'old local module id leaked into client');
assert.ok(!client.includes('@local/'), 'old local package scope leaked into client');
assert.ok(/UNPIN_CLASS_SUFFIX = '_panelUnpin'/.test(client));
assert.ok(/ROW_CLASS_SUFFIX = '_panelRow'/.test(client));
assert.ok(!/fetch\s*\(|XMLHttpRequest|WebSocket|localStorage|sessionStorage/.test(client), 'client must not use the network or storage');

const index = read('index.js');
assert.ok(index.includes('export function apply'), 'host half must export apply()');
assert.ok(index.length < 300, 'host half should stay a tiny stub');

console.log(`verified ${pkg.name}@${pkg.version}: manifest, entries, bundle patch and docs are present`);
