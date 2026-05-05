// Demonstrates Node's Stream API: a file I/O pipeline with a custom Transform.
// Generates 1M lines, squares each integer, writes results — event loop stays free.

import { createReadStream, createWriteStream } from 'fs';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import { stat, unlink } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { SquareTransform } from './transforms.js';
import { startTicker } from './utils.js';
import { createLogger } from './logger.js';
import { spanAsync, setupTracingObserver } from './tracer.js';

const log = createLogger('stream-demo');
setupTracingObserver(log);

const ROW_COUNT = 1_000_000;
const INPUT  = join(tmpdir(), 'stream-demo-in.txt');
const OUTPUT = join(tmpdir(), 'stream-demo-out.txt');

// Writes ROW_COUNT integer lines via a generator streamed to disk — no full-string allocation.
async function generateInput() {
  let bytesWritten = 0;
  await pipeline(
    Readable.from((function* () {
      for (let i = 1; i <= ROW_COUNT; i++) {
        const line = `${i}\n`;
        bytesWritten += line.length; // all ASCII: byte length === char length
        yield line;
      }
    })()),
    createWriteStream(INPUT),
  );
  return bytesWritten;
}

console.log(`\nStream demo: squaring ${ROW_COUNT.toLocaleString()} integers via file I/O pipeline\n`);

log.info('generating input file', { rows: ROW_COUNT });
process.stdout.write('  Generating input file... ');
const inBytes = await spanAsync('generate-input', generateInput);
console.log(`done  (${(inBytes / 1024 / 1024).toFixed(1)} MB)\n`);
log.info('input file ready', { bytes: inBytes, path: INPUT });

const transform = new SquareTransform();
const ticker = startTicker();

log.info('pipeline starting');
await spanAsync('stream-pipeline', () => pipeline(
  createReadStream(INPUT,  { highWaterMark: 64 * 1024 }),
  transform,
  createWriteStream(OUTPUT, { highWaterMark: 64 * 1024 }),
));

const { ticks, elapsed } = ticker.stop();
const { size: outBytes } = await stat(OUTPUT);
log.info('pipeline complete', { lines: transform.linesProcessed, ticks, elapsed });

console.log('Results:');
console.log(`  Lines : ${transform.linesProcessed.toLocaleString()}`);
console.log(`  Input : ${(inBytes  / 1024 / 1024).toFixed(1)} MB`);
console.log(`  Output: ${(outBytes / 1024 / 1024).toFixed(1)} MB`);
console.log(`  Time  : ${elapsed}s  |  Main-thread ticks: ${ticks}  <-- event loop free during I/O`);

await Promise.all([unlink(INPUT), unlink(OUTPUT)]);
