import test from 'node:test';
import assert from 'node:assert/strict';
import { observePosition } from './index.mjs';

test('Exports observePosition function', () => {
  assert.equal(typeof observePosition, 'function');
});

test('Returns cleanup function', () => {
  const cleanup = observePosition({
    geo: null,
    permissions: null,
    win: new EventTarget(),
    doc: new EventTarget(),
    settings: () => ({ auto: false }),
    emit: () => {},
    started: () => {}
  });

  assert.equal(typeof cleanup, 'function');
  cleanup();
});

test('Tracks valid coordinates and stops on cleanup', () => {
  let callback;
  let cleared = false;
  const messages = [];

  const cleanup = observePosition({
    geo: {
      watchPosition(ok) {
        callback = ok;
        return 1;
      },
      clearWatch(id) {
        assert.equal(id, 1);
        cleared = true;
      }
    },
    permissions: null,
    win: new EventTarget(),
    doc: new EventTarget(),
    settings: () => ({ auto: true }),
    emit: (value, status) => {
      messages.push({ value, status });
    },
    started: () => {}
  });

  callback({
    coords: {
      latitude: 36.19,
      longitude: 44.01,
      accuracy: 10
    }
  });

  assert.equal(messages.at(-1).status, 'live');
  assert.equal(messages.at(-1).value[1], 36.19);
  assert.equal(messages.at(-1).value[2], 44.01);

  cleanup();
  assert.equal(cleared, true);
});
