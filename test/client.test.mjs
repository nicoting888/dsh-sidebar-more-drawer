import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';

const source = readFileSync(new URL('../client.js', import.meta.url), 'utf8');

function makeButton(className) {
  return {
    tagName: 'BUTTON',
    className,
    clicks: 0,
    getAttribute(name) {
      return name === 'class' ? this.className : null;
    },
    click() {
      this.clicks += 1;
      if (this.onClick) this.onClick();
    },
  };
}

function createHarness({ ready = true, observer = true, persistent = false } = {}) {
  const buttons = [];
  const observers = [];
  const timers = new Map();
  let nextTimerId = 1;
  let now = 0;

  function addUnpin(name, removeOnClick = !persistent) {
    const button = makeButton(`pluginNine_hash ${name}_panelUnpin`);
    button.onClick = () => {
      if (removeOnClick) {
        const at = buttons.indexOf(button);
        if (at !== -1) buttons.splice(at, 1);
      }
    };
    buttons.push(button);
    return button;
  }

  const row = makeButton('pluginNine_hash _panelRow');
  if (ready) buttons.push(row);

  const windowLike = {
    __ModuleLoader__: {
      load(definition) {
        this.definition = definition;
      },
    },
    setTimeout(fn, ms) {
      const id = nextTimerId++;
      timers.set(id, { fn, due: now + ms, repeat: 0 });
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    },
    setInterval(fn, ms) {
      const id = nextTimerId++;
      timers.set(id, { fn, due: now + ms, repeat: ms });
      return id;
    },
    clearInterval(id) {
      timers.delete(id);
    },
  };

  if (observer) {
    windowLike.MutationObserver = class {
      constructor(callback) {
        this.callback = callback;
        this.connected = false;
        observers.push(this);
      }
      observe() {
        this.connected = true;
      }
      disconnect() {
        this.connected = false;
      }
    };
  }

  const documentLike = {
    documentElement: {},
    querySelector(selector) {
      assert.ok(selector.includes('_panelRow'), `unexpected selector: ${selector}`);
      return buttons.find(button => button.className.includes('_panelRow')) || null;
    },
    querySelectorAll(selector) {
      return selector === 'button' ? buttons.slice() : [];
    },
  };

  const context = vm.createContext({ window: windowLike, document: documentLike });
  vm.runInContext(source, context, { filename: 'client.js' });

  const definition = windowLike.__ModuleLoader__.definition;
  assert.ok(definition, 'client did not register with window.__ModuleLoader__.load');
  const plugin = definition.factory();

  function advance(ms) {
    const target = now + ms;
    for (;;) {
      let next = null;
      for (const [id, timer] of timers) {
        if (timer.due > target) continue;
        if (!next || timer.due < next.timer.due || (timer.due === next.timer.due && id < next.id)) {
          next = { id, timer };
        }
      }
      if (!next) break;
      now = next.timer.due;
      if (next.timer.repeat) next.timer.due += next.timer.repeat;
      else timers.delete(next.id);
      next.timer.fn();
    }
    now = target;
  }

  function triggerMutations() {
    for (const current of observers) {
      if (current.connected) current.callback();
    }
  }

  function apply() {
    const cleanups = [];
    const labels = [];
    plugin.apply({
      effect(install, label) {
        labels.push(label);
        const dispose = install();
        if (typeof dispose === 'function') cleanups.push(dispose);
      },
    });
    return { cleanups, labels };
  }

  return {
    definition,
    plugin,
    buttons,
    timers,
    observers,
    addRow() {
      buttons.push(row);
      return row;
    },
    addUnpin,
    addPlainButton() {
      const button = makeButton('regular_button');
      buttons.push(button);
      return button;
    },
    advance,
    triggerMutations,
    apply,
    connectedObservers() {
      return observers.filter(current => current.connected).length;
    },
  };
}

test('registers under the published module id and exports a client plugin', () => {
  const harness = createHarness();
  assert.equal(harness.definition.id, 'dsh-sidebar-more-drawer');
  assert.ok(Array.isArray(harness.plugin.inject));
  assert.equal(harness.plugin.inject.length, 0);
  assert.equal(typeof harness.plugin.apply, 'function');
  assert.equal(typeof harness.plugin.factory, 'undefined');
});

test('clicks every native unpin button once and ignores unrelated buttons', () => {
  const harness = createHarness();
  const first = harness.addUnpin('first');
  const second = harness.addUnpin('second');
  const plain = harness.addPlainButton();

  const { labels } = harness.apply();
  assert.deepEqual(labels, ['dsh-sidebar-more-drawer: collapse plugin entries']);
  assert.equal(first.clicks, 1);
  assert.equal(second.clicks, 1);
  assert.equal(plain.clicks, 0);
  assert.ok(!harness.buttons.includes(first));
  assert.ok(!harness.buttons.includes(second));
  assert.equal(harness.connectedObservers(), 1);
});

test('waits until a native sidebar row exists before touching buttons', () => {
  const harness = createHarness({ ready: false });
  const unpin = harness.addUnpin('late-sidebar');

  harness.apply();
  assert.equal(unpin.clicks, 0, 'must not unpin before the sidebar has rendered');
  assert.equal(harness.connectedObservers(), 1);

  harness.addRow();
  harness.triggerMutations();
  assert.equal(unpin.clicks, 1);
});

test('disconnects after the sidebar settles and leaves later pins alone', () => {
  const harness = createHarness();
  harness.addUnpin('initial');
  harness.apply();
  harness.triggerMutations();

  harness.advance(1499);
  assert.equal(harness.connectedObservers(), 1, 'quiet window must last 1.5 seconds');
  harness.advance(1);
  assert.equal(harness.connectedObservers(), 0);
  assert.equal(harness.timers.size, 0, 'all timers are released after stopping');

  const manualRepin = harness.addUnpin('repinned-by-user');
  harness.triggerMutations();
  harness.advance(5000);
  assert.equal(manualRepin.clicks, 0);
  assert.ok(harness.buttons.includes(manualRepin));
});

test('a late-registering panel cancels the quiet timer and is still collapsed', () => {
  const harness = createHarness();
  harness.addUnpin('first-wave');
  harness.apply();
  harness.triggerMutations();

  harness.advance(1000);
  const late = harness.addUnpin('second-wave');
  harness.triggerMutations();
  assert.equal(late.clicks, 1);
  assert.ok(!harness.buttons.includes(late));

  harness.advance(1000);
  assert.equal(harness.connectedObservers(), 1, 'the earlier quiet deadline must have been cancelled');
  harness.triggerMutations();
  harness.advance(1500);
  assert.equal(harness.connectedObservers(), 0);
  assert.equal(harness.timers.size, 0);
});

test('gives up at the 10 second deadline even if an unpin control refuses to disappear', () => {
  const harness = createHarness({ persistent: true });
  const stuck = harness.addUnpin('stuck');
  harness.apply();
  assert.equal(stuck.clicks, 1);

  harness.advance(10000);
  assert.equal(harness.connectedObservers(), 0);
  assert.equal(harness.timers.size, 0);
  const clicksAtStop = stuck.clicks;

  const later = harness.addUnpin('later');
  harness.triggerMutations();
  harness.advance(2000);
  assert.equal(stuck.clicks, clicksAtStop);
  assert.equal(later.clicks, 0);
});

test('returns a cleanup function that releases observers and every timer', () => {
  const harness = createHarness();
  const { cleanups, labels } = harness.apply();
  assert.equal(labels.length, 1);
  assert.equal(typeof cleanups[0], 'function');
  assert.equal(harness.connectedObservers(), 1);
  assert.ok(harness.timers.size > 0);

  cleanups[0]();
  assert.equal(harness.connectedObservers(), 0);
  assert.equal(harness.timers.size, 0);

  const afterDispose = harness.addUnpin('after-dispose');
  harness.triggerMutations();
  harness.advance(5000);
  assert.equal(afterDispose.clicks, 0);
});

test('supports the ctx.on(dispose) fallback when ctx.effect is unavailable', () => {
  const harness = createHarness({ ready: true });
  let dispose;
  harness.plugin.apply({
    on(event, callback) {
      assert.equal(event, 'dispose');
      dispose = callback;
    },
  });
  assert.equal(typeof dispose, 'function');
  assert.equal(harness.connectedObservers(), 1);
  dispose();
  assert.equal(harness.connectedObservers(), 0);
  assert.equal(harness.timers.size, 0);
});

test('falls back to the interval when MutationObserver is unavailable', () => {
  const harness = createHarness({ observer: false });
  const unpin = harness.addUnpin('no-observer');
  harness.apply();
  assert.equal(unpin.clicks, 1);
  assert.equal(harness.connectedObservers(), 0);

  harness.advance(200);
  harness.advance(1500);
  assert.equal(harness.timers.size, 0);
});
