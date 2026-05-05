const LEVELS = { debug: 0, info: 1, warn: 2, error: 3 };

function write(minLevel, level, context, msg, data) {
  if ((LEVELS[level] ?? 0) < (LEVELS[minLevel] ?? 1)) return;
  process.stderr.write(
    JSON.stringify({ time: new Date().toISOString(), level, context, msg, ...data }) + '\n',
  );
}

export function createLogger(context, level = process.env.LOG_LEVEL ?? 'info') {
  return {
    debug: (msg, data = {}) => write(level, 'debug', context, msg, data),
    info:  (msg, data = {}) => write(level, 'info',  context, msg, data),
    warn:  (msg, data = {}) => write(level, 'warn',  context, msg, data),
    error: (msg, data = {}) => write(level, 'error', context, msg, data),
  };
}
