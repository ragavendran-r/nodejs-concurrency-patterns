# Node.js Concurrency Patterns

A hands-on project showing three approaches to CPU-intensive and I/O-heavy work in Node.js, and how each one affects the event loop.

## The problem

Node.js runs JavaScript on a single thread. A long-running synchronous operation (prime search, image processing, parsing) blocks the entire event loop — no timers fire, no requests are handled, nothing moves until the work finishes.

Each sample in this project measures **main-thread ticks** (a `setInterval` firing every 50 ms) alongside the actual work. Zero ticks = event loop was frozen. Positive ticks = event loop stayed free.

## Project layout

```
src/
  main.js                # Sample 1 — worker-thread orchestrator
  prime-worker.js        # Sample 1 — worker that counts primes in a range
  blocking-comparison.js # Sample 2 — blocking vs setImmediate chunking
  stream-demo.js         # Sample 3 — file I/O pipeline
  utils.js               # Shared — isPrime, countPrimesInRange, processArrayChunked, startTicker
  transforms.js          # Shared — SquareTransform (custom Transform subclass)
  worker-protocol.js     # Shared — MSG constants for the worker ↔ main message contract
  logger.js              # Shared — structured JSON logger (stderr, level-filtered)
  tracer.js              # Shared — performance span/measure wrappers + PerformanceObserver
test/
  utils.test.js
  transforms.test.js
  logger.test.js
  tracer.test.js
```

## Samples

### 1. Worker threads (`npm start`)

Offloads a prime count across all available CPU cores using `worker_threads`. The main thread spawns one worker per core, each covering a slice of the range, then `Promise.all` collects the results.

```
src/main.js          # orchestrator — spawns workers, collects results
src/prime-worker.js  # worker — counts primes in an assigned range
```

The main thread stays completely free while workers run in parallel on separate OS threads. Tick count scales with the number of cores and how long the workers take.

**Best for:** CPU-bound work that needs true parallelism.

---

### 2. Blocking vs. `setImmediate` chunking (`npm run blocking`)

Two parts back-to-back to make the contrast obvious.

```
src/blocking-comparison.js
```

**Part 1 — blocking:** Counts primes on the main thread synchronously. The `setInterval` ticker never fires (0 ticks) because the event loop is stuck.

**Part 2 — chunked with `setImmediate`:** Sums a 5 M-element array by processing 10,000 elements at a time, then calling `setImmediate()` to yield before the next slice. The ticker fires between chunks, proving the event loop remains available.

```
Blocking prime count  →  ticks: 0   (event loop frozen)
Chunked array sum     →  ticks: >0  (event loop free between chunks)
```

**Best for:** Work that must stay on the main thread but can be broken into discrete slices.

---

### 3. Node Streams (`npm run stream`)

Builds a read → transform → write file pipeline over 1 M integers using the Streams API.

```
src/stream-demo.js
```

- `createReadStream` reads the input file in 64 KB chunks
- `SquareTransform` (custom `Transform` subclass) buffers incomplete lines across chunk boundaries, parses each integer, and emits `n -> n²`
- `createWriteStream` writes the output file in 64 KB chunks
- `pipeline()` from `stream/promises` wires everything together and handles cleanup on error

Backpressure is built in: when the writable side is full the readable pauses automatically. The event loop yields during I/O waits, so the ticker fires throughout.

**Best for:** Large data that can be processed incrementally as it arrives (files, network, stdin).

---

## Running the samples

```bash
npm start          # worker threads — parallel prime count
npm run blocking   # main-thread blocking vs setImmediate chunking
npm run stream     # file I/O pipeline with a custom Transform
```

Requires Node.js ≥ 18 (top-level `await`, `performance` global, `stream/promises`).

---

## Logging and tracing

All scripts emit structured logs to **stderr** and record performance spans using Node's built-in `node:perf_hooks`. stdout remains the clean human-readable demo output.

### Logger (`src/logger.js`)

Writes newline-delimited JSON to stderr. Each entry has `time`, `level`, `context`, `msg`, and any extra fields passed as data.

```bash
# default level is info — debug messages are suppressed
npm run blocking

# show debug messages (worker spawning, individual results)
LOG_LEVEL=debug npm start
```

Sample log line:
```json
{"time":"2026-05-04T17:15:52.105Z","level":"info","context":"blocking-comparison","msg":"blocking prime count complete","total":148933,"ticks":0,"elapsed":"0.086"}
```

### Tracer (`src/tracer.js`)

`span(name, fn)` and `spanAsync(name, fn)` wrap any operation with `performance.mark` / `performance.measure`. Each script calls `setupTracingObserver(log)` once to pipe those measurements back through the logger:

```json
{"time":"2026-05-04T17:15:52.215Z","level":"info","context":"blocking-comparison","msg":"measure","span":"prime-count:blocking","ms":85.22}
{"time":"2026-05-04T17:15:52.266Z","level":"info","context":"blocking-comparison","msg":"measure","span":"array-sum:chunked","ms":51.38}
```

Spans used across the project:

| Span name | Script | What it measures |
|---|---|---|
| `prime-count:blocking` | `blocking-comparison` | Synchronous prime count |
| `array-sum:chunked` | `blocking-comparison` | `setImmediate`-yielding array sum |
| `prime-count:workers` | `main` | Full parallel worker pool |
| `prime-count:worker-N` | `prime-worker` | Per-worker prime count |
| `generate-input` | `stream-demo` | Input file generation |
| `stream-pipeline` | `stream-demo` | Full read → transform → write pipeline |

---

## Testing

Tests use Node's built-in [`node:test`](https://nodejs.org/api/test.html) runner — no extra dependencies.

```bash
npm test
```

```
▶ createLogger       ✔ 8 tests
▶ span               ✔ 3 tests
▶ spanAsync          ✔ 4 tests
▶ isPrime            ✔ 5 tests
▶ countPrimesInRange ✔ 4 tests
▶ processArrayChunked ✔ 5 tests
▶ SquareTransform    ✔ 6 tests

tests 35 | pass 35
```

### What is tested

| File | Suite | What it covers |
|---|---|---|
| `test/logger.test.js` | `createLogger` | JSON output shape, data field spreading, level filtering, per-instance context |
| `test/tracer.test.js` | `span` | Return value pass-through, measure recorded on success and on throw |
| | `spanAsync` | Return value pass-through, measure recorded on resolve and on reject, async duration |
| `test/utils.test.js` | `isPrime` | Edge cases: below 2, even numbers, known primes and composites |
| | `countPrimesInRange` | Correct counts for small ranges including single-element and zero-prime ranges |
| | `processArrayChunked` | Sum correctness, empty array, oversized chunk, and event-loop yield verification |
| | `startTicker` | (covered indirectly via `processArrayChunked` yield test) |
| `test/transforms.test.js` | `SquareTransform` | Single line, multi-line chunk, line split across chunks, no trailing newline (`_flush`), `linesProcessed` counter |

Pure logic lives in `src/utils.js`, `src/transforms.js`, `src/logger.js`, and `src/tracer.js` so it can be imported by both the scripts and the tests without triggering any side effects.

---

## Concept summary

| Approach | Parallelism | Event loop | When to use |
|---|---|---|---|
| Worker threads | True (multi-core) | Always free | CPU-bound, needs max throughput |
| `setImmediate` chunking | None | Free between chunks | CPU work that can be sliced |
| Streams | None | Free during I/O waits | Large sequential data, I/O pipelines |
