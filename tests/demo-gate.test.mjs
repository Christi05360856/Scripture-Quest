import test from 'node:test';
import assert from 'node:assert/strict';
import { isDemoAllowed, isDemo, DEMO_STORAGE_KEY } from '../src/utils/demoGate.mjs';

function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
}

test('production builds forbid demo mode even with ?demo=1 or stored flag', () => {
  const prodEnv = { DEV: false, PROD: true };
  const storage = makeStorage({ [DEMO_STORAGE_KEY]: '1' });

  assert.equal(isDemoAllowed(prodEnv), false);
  assert.equal(isDemo(prodEnv, '?demo=1', storage), false);
  assert.equal(storage.getItem(DEMO_STORAGE_KEY), null);
});

test('explicit preview build (VITE_ENABLE_DEMO=true) permits ?demo=1 and ?demo=0 opt-out', () => {
  const previewEnv = { DEV: false, VITE_ENABLE_DEMO: 'true' };
  const storage = makeStorage();

  assert.equal(isDemoAllowed(previewEnv), true);
  assert.equal(isDemo(previewEnv, '', storage), false);
  assert.equal(isDemo(previewEnv, '?demo=1', storage), true);
  assert.equal(storage.getItem(DEMO_STORAGE_KEY), '1');
  assert.equal(isDemo(previewEnv, '?demo=0', storage), false);
  assert.equal(storage.getItem(DEMO_STORAGE_KEY), null);
});

test('VITE_DEFAULT_DEMO defaults preview to demo unless ?demo=0 is passed', () => {
  const previewDefault = { DEV: true, VITE_DEFAULT_DEMO: 'true' };
  const storage = makeStorage();

  assert.equal(isDemo(previewDefault, '', storage), true);
  assert.equal(isDemo(previewDefault, '?demo=0', storage), false);
});
