export function isPrime(n) {
  if (n < 2) return false;
  if (n === 2) return true;
  if (n % 2 === 0) return false;
  const limit = Math.sqrt(n);
  for (let i = 3; i <= limit; i += 2) {
    if (n % i === 0) return false;
  }
  return true;
}

export function countPrimesInRange(start, end) {
  let count = 0;
  for (let n = start; n <= end; n++) {
    if (isPrime(n)) count++;
  }
  return count;
}

// setImmediate yields after each slice so timers and I/O callbacks can run between chunks.
export function processArrayChunked(array, chunkSize) {
  return new Promise((resolve) => {
    let i = 0;
    let sum = 0;

    function processChunk() {
      const end = Math.min(i + chunkSize, array.length);
      while (i < end) {
        sum += array[i++];
      }
      if (i < array.length) {
        setImmediate(processChunk);
      } else {
        resolve(sum);
      }
    }

    processChunk();
  });
}

export function startTicker(onTick = () => {}, interval = 50) {
  let ticks = 0;
  const start = performance.now();
  const id = setInterval(() => { ticks++; onTick(ticks); }, interval);
  return {
    stop() {
      clearInterval(id);
      return { ticks, elapsed: ((performance.now() - start) / 1000).toFixed(3) };
    },
  };
}
