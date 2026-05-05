import { Worker } from 'worker_threads';
import os from 'os';
import { startTicker } from './utils.js';
import { MSG } from './worker-protocol.js';
import { createLogger } from './logger.js';
import { spanAsync, setupTracingObserver } from './tracer.js';

const log = createLogger('main');
setupTracingObserver(log);

const UPPER_LIMIT = 2_000_000;
const NUM_WORKERS = os.cpus().length;

function spawnWorker(start, end, workerId) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('prime-worker.js', import.meta.url), {
      workerData: { start, end, workerId },
    });

    let settled = false;

    worker.on('message', (msg) => {
      if (msg.type === MSG.PROGRESS) {
        log.debug(msg.message, { workerId });
        console.log(`  [${msg.message}]`);
      } else if (msg.type === MSG.RESULT) {
        settled = true;
        log.debug('worker result received', { workerId, result: msg.result });
        resolve(msg.result);
      }
    });

    worker.on('error', (err) => {
      settled = true;
      log.error('worker error', { workerId, err: err.message });
      reject(err);
    });

    worker.on('exit', (code) => {
      if (!settled && code !== 0) {
        log.error('worker exited with non-zero code', { workerId, code });
        reject(new Error(`Worker ${workerId} exited with code ${code}`));
      }
    });
  });
}

async function countPrimesWithWorkers() {
  console.log(`\nCounting primes up to ${UPPER_LIMIT.toLocaleString()} using ${NUM_WORKERS} workers...\n`);
  log.info('starting worker pool', { workers: NUM_WORKERS, limit: UPPER_LIMIT });

  const chunkSize = Math.ceil(UPPER_LIMIT / NUM_WORKERS);
  const ticker = startTicker((t) => process.stdout.write(`\r  Main thread is free... (${t} ticks)`));

  const promises = Array.from({ length: NUM_WORKERS }, (_, i) => {
    const rangeStart = i * chunkSize + 1;
    const rangeEnd = Math.min((i + 1) * chunkSize, UPPER_LIMIT);
    log.debug('spawning worker', { workerId: i + 1, rangeStart, rangeEnd });
    return spawnWorker(rangeStart, rangeEnd, i + 1);
  });

  const counts = await spanAsync('prime-count:workers', () => Promise.all(promises));
  const { ticks, elapsed } = ticker.stop();
  const total = counts.reduce((sum, c) => sum + c, 0);

  log.info('worker pool complete', { total, workers: NUM_WORKERS, ticks, elapsed });

  console.log(`\n\nResults:`);
  counts.forEach((c, i) => console.log(`  Worker ${i + 1}: ${c.toLocaleString()} primes`));
  console.log(`  Total : ${total.toLocaleString()} primes`);
  console.log(`  Time  : ${elapsed}s  |  Workers: ${NUM_WORKERS}  |  Main-thread ticks: ${ticks}`);
}

countPrimesWithWorkers().catch((err) => {
  log.error('fatal', { err: err.message });
  process.exit(1);
});
