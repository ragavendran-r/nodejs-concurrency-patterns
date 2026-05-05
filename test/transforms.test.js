import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'stream';
import { SquareTransform } from '../src/transforms.js';

async function collect(readable) {
  const chunks = [];
  for await (const chunk of readable) chunks.push(chunk.toString());
  return chunks.join('');
}

describe('SquareTransform', () => {
  test('squares a single integer line', async () => {
    const out = await collect(Readable.from(['3\n']).pipe(new SquareTransform()));
    assert.equal(out, '3 -> 9\n');
  });

  test('squares multiple lines in one chunk', async () => {
    const out = await collect(Readable.from(['1\n2\n3\n']).pipe(new SquareTransform()));
    assert.equal(out, '1 -> 1\n2 -> 4\n3 -> 9\n');
  });

  test('handles a line split across two chunks', async () => {
    // "2" arrives in the first chunk without its newline; "\n3\n" in the second
    const out = await collect(Readable.from(['1\n2', '\n3\n']).pipe(new SquareTransform()));
    assert.equal(out, '1 -> 1\n2 -> 4\n3 -> 9\n');
  });

  test('flushes the final line when there is no trailing newline', async () => {
    const out = await collect(Readable.from(['4\n5']).pipe(new SquareTransform()));
    assert.equal(out, '4 -> 16\n5 -> 25\n');
  });

  test('tracks linesProcessed correctly', async () => {
    const t = new SquareTransform();
    await collect(Readable.from(['1\n2\n3\n']).pipe(t));
    assert.equal(t.linesProcessed, 3);
  });

  test('handles a stream of a single number with no newline', async () => {
    const out = await collect(Readable.from(['7']).pipe(new SquareTransform()));
    assert.equal(out, '7 -> 49\n');
  });

  test('produces no output for an empty stream', async () => {
    const out = await collect(Readable.from(['']).pipe(new SquareTransform()));
    assert.equal(out, '');
  });
});
