import { workerData, parentPort } from 'worker_threads';
import { countPrimesInRange } from './utils.js';
import { MSG } from './worker-protocol.js';
import { createLogger } from './logger.js';
import { span } from './tracer.js';

const { start, end, workerId } = workerData;
const log = createLogger(`worker-${workerId}`);

log.debug('started', { start, end });
parentPort.postMessage({ type: MSG.PROGRESS, workerId, message: `Worker ${workerId} started: range [${start}, ${end}]` });

const result = span(`prime-count:worker-${workerId}`, () => countPrimesInRange(start, end));

log.debug('finished', { start, end, result });
parentPort.postMessage({ type: MSG.RESULT, workerId, result });
