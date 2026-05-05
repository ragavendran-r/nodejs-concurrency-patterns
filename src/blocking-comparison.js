// Runs the same prime count on the MAIN thread to show event-loop blocking.
// Compare the tick count here vs `npm start` — it will be 0 (event loop is stuck).

import { countPrimesInRange, processArrayChunked, startTicker } from './utils.js';
import { createLogger } from './logger.js';
import { span, spanAsync, setupTracingObserver } from './tracer.js';

const log = createLogger('blocking-comparison');
setupTracingObserver(log);

const UPPER_LIMIT = 2_000_000;
const ARRAY_SIZE = 5_000_000;
const CHUNK_SIZE = 10_000;

// --- Part 1: Blocking prime count ---
console.log(`\nCounting primes up to ${UPPER_LIMIT.toLocaleString()} on the MAIN thread (blocking)...\n`);

log.info('starting blocking prime count', { limit: UPPER_LIMIT });
const ticker1 = startTicker();
const total = span('prime-count:blocking', () => countPrimesInRange(2, UPPER_LIMIT));
const { ticks, elapsed } = ticker1.stop();
log.info('blocking prime count complete', { total, ticks, elapsed });

console.log(`Results:`);
console.log(`  Total : ${total.toLocaleString()} primes`);
console.log(`  Time  : ${elapsed}s  |  Main-thread ticks: ${ticks}  <-- should be 0, event loop was blocked`);

// --- Part 2: Chunked array processing with setImmediate ---
console.log(`\nProcessing array of ${ARRAY_SIZE.toLocaleString()} numbers in chunks of ${CHUNK_SIZE.toLocaleString()} (setImmediate yield)...\n`);

log.info('starting chunked array sum', { size: ARRAY_SIZE, chunkSize: CHUNK_SIZE });
const data = Array.from({ length: ARRAY_SIZE }, (_, i) => i + 1);
const ticker2 = startTicker();
const sum = await spanAsync('array-sum:chunked', () => processArrayChunked(data, CHUNK_SIZE));
const { ticks: ticks2, elapsed: elapsed2 } = ticker2.stop();
log.info('chunked array sum complete', { sum, ticks: ticks2, elapsed: elapsed2 });

console.log(`Results:`);
console.log(`  Sum   : ${sum.toLocaleString()}`);
console.log(`  Time  : ${elapsed2}s  |  Main-thread ticks: ${ticks2}  <-- event loop stayed free between chunks`);
