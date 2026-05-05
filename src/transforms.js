import { Transform } from 'stream';

export class SquareTransform extends Transform {
  constructor() {
    super();
    this._tail = '';
    this.linesProcessed = 0;
  }

  _squareLine(line) {
    const n = parseInt(line, 10);
    this.push(`${n} -> ${n * n}\n`);
    this.linesProcessed++;
  }

  _transform(chunk, _enc, cb) {
    const text = this._tail + chunk.toString();
    const lines = text.split('\n');
    this._tail = lines.pop(); // last element may be incomplete
    for (const line of lines) {
      if (line) this._squareLine(line);
    }
    cb();
  }

  _flush(cb) {
    if (this._tail) this._squareLine(this._tail);
    cb();
  }
}
