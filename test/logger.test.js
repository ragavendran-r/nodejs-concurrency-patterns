import { describe, test, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createLogger } from '../src/logger.js';

let captured = [];
let originalWrite;

// Redirect stderr to capture log lines without polluting test output.
function installCapture() {
  captured = [];
  originalWrite = process.stderr.write.bind(process.stderr);
  process.stderr.write = (chunk) => { captured.push(chunk.toString()); return true; };
}

function restoreCapture() {
  process.stderr.write = originalWrite;
}

function lastEntry() {
  return JSON.parse(captured.at(-1));
}

describe('createLogger', () => {
  beforeEach(installCapture);
  afterEach(restoreCapture);

  test('info() writes a JSON line to stderr', () => {
    createLogger('ctx').info('hello');
    assert.equal(captured.length, 1);
    const e = lastEntry();
    assert.equal(e.level,   'info');
    assert.equal(e.context, 'ctx');
    assert.equal(e.msg,     'hello');
    assert.ok(e.time, 'time field should be present');
  });

  test('extra data fields are spread into the entry', () => {
    createLogger('ctx').info('with data', { requestId: 42 });
    assert.equal(lastEntry().requestId, 42);
  });

  test('warn() writes level warn', () => {
    createLogger('ctx').warn('watch out');
    assert.equal(lastEntry().level, 'warn');
  });

  test('error() writes level error', () => {
    createLogger('ctx').error('boom');
    assert.equal(lastEntry().level, 'error');
  });

  test('debug() is suppressed when logger is at info level', () => {
    createLogger('ctx', 'info').debug('quiet');
    assert.equal(captured.length, 0);
  });

  test('debug() is emitted when logger is at debug level', () => {
    createLogger('ctx', 'debug').debug('verbose');
    assert.equal(captured.length, 1);
    assert.equal(lastEntry().level, 'debug');
  });

  test('higher-level messages pass through a warn-level logger', () => {
    const log = createLogger('ctx', 'warn');
    log.debug('no');
    log.info('no');
    log.warn('yes');
    log.error('yes');
    assert.equal(captured.length, 2);
  });

  test('context is preserved per logger instance', () => {
    createLogger('alpha').info('a');
    createLogger('beta').info('b');
    assert.equal(JSON.parse(captured[0]).context, 'alpha');
    assert.equal(JSON.parse(captured[1]).context, 'beta');
  });
});
