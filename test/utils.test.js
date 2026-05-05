import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { isPrime, countPrimesInRange, processArrayChunked, startTicker } from '../src/utils.js';

describe('isPrime', () => {
  test('returns false for values below 2', () => {
    assert.equal(isPrime(-1), false);
    assert.equal(isPrime(0),  false);
    assert.equal(isPrime(1),  false);
  });

  test('returns true for 2 (smallest prime)', () => {
    assert.equal(isPrime(2), true);
  });

  test('returns false for even numbers greater than 2', () => {
    assert.equal(isPrime(4),   false);
    assert.equal(isPrime(100), false);
  });

  test('returns true for known primes', () => {
    for (const p of [2, 3, 5, 7, 11, 13, 17, 19, 23, 97]) {
      assert.equal(isPrime(p), true, `expected ${p} to be prime`);
    }
  });

  test('returns false for known composites', () => {
    for (const n of [4, 6, 8, 9, 10, 15, 25, 49]) {
      assert.equal(isPrime(n), false, `expected ${n} to be composite`);
    }
  });
});

describe('countPrimesInRange', () => {
  test('counts primes in [2, 10] — expects 4', () => {
    assert.equal(countPrimesInRange(2, 10), 4); // 2 3 5 7
  });

  test('counts primes in [1, 1] — expects 0', () => {
    assert.equal(countPrimesInRange(1, 1), 0);
  });

  test('counts a range containing exactly one prime', () => {
    assert.equal(countPrimesInRange(7, 7), 1);
  });

  test('counts primes in [1, 20] — expects 8', () => {
    assert.equal(countPrimesInRange(1, 20), 8); // 2 3 5 7 11 13 17 19
  });
});

describe('processArrayChunked', () => {
  test('sums a small array correctly', async () => {
    assert.equal(await processArrayChunked([1, 2, 3, 4, 5], 2), 15);
  });

  test('works when chunk size exceeds array length', async () => {
    assert.equal(await processArrayChunked([10, 20, 30], 100), 60);
  });

  test('returns 0 for an empty array', async () => {
    assert.equal(await processArrayChunked([], 10), 0);
  });

  test('produces correct sum for a large array', async () => {
    // sum of 1..100 = 5050
    const arr = Array.from({ length: 100 }, (_, i) => i + 1);
    assert.equal(await processArrayChunked(arr, 10), 5050);
  });

  test('yields to the event loop between chunks', async () => {
    let ticks = 0;
    const ticker = setInterval(() => ticks++, 0);
    // 1000 items in chunks of 10 → 100 setImmediate yields
    await processArrayChunked(Array.from({ length: 1000 }, (_, i) => i), 10);
    clearInterval(ticker);
    assert.ok(ticks > 0, 'setInterval should have fired at least once between chunks');
  });
});

describe('startTicker', () => {
  test('stop() returns ticks and elapsed', async () => {
    const ticker = startTicker();
    await new Promise((r) => setTimeout(r, 60)); // wait at least one 50ms tick
    const result = ticker.stop();
    assert.ok(typeof result.ticks === 'number');
    assert.ok(typeof result.elapsed === 'string');
    assert.ok(result.ticks >= 1, 'at least one tick should have fired in 60ms');
    assert.ok(parseFloat(result.elapsed) > 0);
  });

  test('onTick callback receives the current tick count', async () => {
    const counts = [];
    const ticker = startTicker((t) => counts.push(t));
    await new Promise((r) => setTimeout(r, 60));
    ticker.stop();
    assert.ok(counts.length >= 1);
    assert.equal(counts[0], 1, 'first callback receives 1');
  });

  test('stop() prevents further ticks', async () => {
    const ticker = startTicker();
    const { ticks } = ticker.stop();
    await new Promise((r) => setTimeout(r, 100));
    // ticks should not have increased after stop()
    assert.equal(ticker.stop().ticks, ticks);
  });
});
