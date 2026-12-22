import assert from 'node:assert/strict';
import { test } from 'node:test';
import { graphicsKey, graphicsChanged, staticPreferred, setStaticPreferred } from '../src/features/observable/graphicsPreference.ts';

test('graphics choice survives component remount when storage rejects writes', () => {
  let stored = null;
  let blocked = false;
  const win = new EventTarget();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
    getItem(key) { assert.equal(key, graphicsKey); return stored; },
    setItem(key, value) { assert.equal(key, graphicsKey); if (blocked) throw Error('blocked'); stored = value; },
    removeItem(key) { assert.equal(key, graphicsKey); if (blocked) throw Error('blocked'); stored = null; }
  }});
  Object.defineProperty(globalThis, 'window', { configurable: true, value: win });
  const observed = [];
  win.addEventListener(graphicsChanged, e => observed.push(e.detail));
  try {
    assert.equal(staticPreferred(), false);
    blocked = true;
    setStaticPreferred(true);
    assert.equal(staticPreferred(), true);
    setStaticPreferred(false);
    assert.equal(staticPreferred(), false);
    blocked = false;
    setStaticPreferred(true);
    assert.equal(stored, 'static');
    assert.equal(staticPreferred(), true);
    stored = null;
    assert.equal(staticPreferred(), false);
    assert.deepEqual(observed, [true, false, true]);
  } finally {
    delete globalThis.window;
    delete globalThis.localStorage;
  }
});
