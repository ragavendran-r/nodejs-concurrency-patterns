import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { span, spanAsync, setupTracingObserver } from '../src/tracer.js';
import { createLogger } from '../src/logger.js';

describe('span', () => {
  test('returns the function result', () => {
    assert.equal(span('t:sync-return', () => 42), 42);
  });

  test('records a performance measure', () => {
    const name = `t:sync-measure-${Date.now()}`;
    span(name, () => {});
    const [entry] = performance.getEntriesByName(name, 'measure');
    assert.ok(entry, 'measure entry should exist');
    assert.ok(entry.duration >= 0);
  });

  test('records a measure even when the function throws', () => {
    const name = `t:sync-throw-${Date.now()}`;
    assert.throws(() => span(name, () => { throw new Error('boom'); }), /boom/);
    assert.equal(performance.getEntriesByName(name, 'measure').length, 1);
  });
});

describe('spanAsync', () => {
  test('returns the resolved value', async () => {
    assert.equal(await spanAsync('t:async-return', async () => 'ok'), 'ok');
  });

  test('records a performance measure', async () => {
    const name = `t:async-measure-${Date.now()}`;
    await spanAsync(name, async () => {});
    const [entry] = performance.getEntriesByName(name, 'measure');
    assert.ok(entry, 'measure entry should exist');
    assert.ok(entry.duration >= 0);
  });

  test('records a measure even when the async function rejects', async () => {
    const name = `t:async-reject-${Date.now()}`;
    await assert.rejects(
      () => spanAsync(name, async () => { throw new Error('oops'); }),
      /oops/,
    );
    assert.equal(performance.getEntriesByName(name, 'measure').length, 1);
  });

  test('measure duration covers actual async time', async () => {
    const name = `t:async-duration-${Date.now()}`;
    await spanAsync(name, () => new Promise((r) => setImmediate(r)));
    const [entry] = performance.getEntriesByName(name, 'measure');
    assert.ok(entry.duration > 0, 'duration should be positive for an async operation');
  });
});

describe('setupTracingObserver', () => {
  test('pipes measures into the logger as info entries', async () => {
    const captured = [];
    const original = process.stderr.write.bind(process.stderr);
    process.stderr.write = (chunk) => { captured.push(chunk.toString()); return true; };

    const log = createLogger('tracer-obs-test', 'info');
    const obs = setupTracingObserver(log);
    const name = `t:obs-${Date.now()}`;

    span(name, () => {});

    // PerformanceObserver fires asynchronously — wait one tick for it to flush
    await new Promise((r) => setImmediate(r));

    obs.disconnect();
    process.stderr.write = original;

    const entry = captured.map((l) => JSON.parse(l)).find((e) => e.span === name);
    assert.ok(entry, 'observer should have logged the measure');
    assert.equal(entry.msg, 'measure');
    assert.ok(typeof entry.ms === 'number');
  });
});
