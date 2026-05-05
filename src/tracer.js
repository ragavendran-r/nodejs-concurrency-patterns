import { performance, PerformanceObserver } from 'node:perf_hooks';

export function span(name, fn) {
  performance.mark(`${name}:start`);
  try {
    return fn();
  } finally {
    performance.mark(`${name}:end`);
    performance.measure(name, `${name}:start`, `${name}:end`);
  }
}

export async function spanAsync(name, fn) {
  performance.mark(`${name}:start`);
  try {
    return await fn();
  } finally {
    performance.mark(`${name}:end`);
    performance.measure(name, `${name}:start`, `${name}:end`);
  }
}

// Call once per process to pipe performance measures into the logger.
export function setupTracingObserver(log) {
  const obs = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      log.info('measure', { span: entry.name, ms: +entry.duration.toFixed(3) });
    }
  });
  obs.observe({ type: 'measure', buffered: false });
  return obs;
}
