/* Speeds speech up or slows it down without changing its pitch, for servers that
 * ignore the "speed" request field. Loaded as a classic script by the player window,
 * so everything here is a global.
 *
 * WSOLA: the output is built from overlapping, windowed frames of the input, taken
 * "speed" times further apart than they are laid down. Each frame's start is nudged
 * to where the waveform best continues the previous frame, so pitch periods line up.
 * It works on a stream: push() returns whatever output is ready, flush() the rest. */

"use strict";

const STRETCH_FRAME_S = 0.03;
const STRETCH_SEARCH_S = 0.008; // each way; together covers a full period down to ~65 Hz
const STRETCH_COARSE_RATE = 12000; // the first search pass compares at about this rate

class TimeStretcher {
  constructor(rate, speed) {
    this.speed = speed;
    this.hop = Math.round((rate * STRETCH_FRAME_S) / 2); // output step: half a frame
    this.search = Math.round(rate * STRETCH_SEARCH_S);
    this.coarse = Math.max(1, Math.round(rate / STRETCH_COARSE_RATE));
    this.fade = new Float32Array(this.hop); // rising half of a Hann window
    for (let i = 0; i < this.hop; i++) this.fade[i] = 0.5 - 0.5 * Math.cos((Math.PI * (i + 0.5)) / this.hop);

    this.input = new Float32Array(rate); // unconsumed input; input[0] is frame number `base`
    this.length = 0;
    this.base = 0;
    this.total = 0; // input frames received
    this.steps = 0; // output hops produced
    this.next = 0; // where the input continues after the last output hop
  }

  /** Add input samples (Float32Array); returns the output that is ready. */
  push(samples) {
    if (this.speed === 1) return samples;
    this.append(samples);
    this.total += samples.length;
    return this.run();
  }

  /** The rest of the output, once the input has ended. */
  flush() {
    if (this.speed === 1 || !this.total) return new Float32Array(0);
    const remaining = Math.round(this.total / this.speed) - this.steps * this.hop;
    if (remaining <= 0) return new Float32Array(0);
    // Silence after the end lets the last frames be searched and faded like any other.
    this.append(new Float32Array(Math.ceil(remaining * this.speed) + 4 * (this.hop + this.search)));
    return this.run(Math.ceil(remaining / this.hop)).slice(0, remaining);
  }

  append(samples) {
    const needed = this.length + samples.length;
    if (needed > this.input.length) {
      const grown = new Float32Array(Math.max(needed, this.input.length * 2));
      grown.set(this.input.subarray(0, this.length));
      this.input = grown;
    }
    this.input.set(samples, this.length);
    this.length = needed;
  }

  run(maxSteps = Infinity) {
    const { hop, search, fade } = this;
    const blocks = [];
    while (blocks.length < maxSteps) {
      const target = Math.round(this.steps * hop * this.speed); // ideal start of this frame
      const end = Math.max(target + search, this.next) + 2 * hop;
      if (end > this.base + this.length) break;

      const start = this.steps === 0 ? 0 : this.bestStart(target);
      const from = this.next - this.base;
      const to = start - this.base;
      const block = new Float32Array(hop);
      for (let i = 0; i < hop; i++) {
        block[i] = this.input[from + i] * (1 - fade[i]) + this.input[to + i] * fade[i];
      }
      blocks.push(block);
      this.next = start + hop;
      this.steps++;
    }
    this.discard();

    const out = new Float32Array(blocks.length * hop);
    blocks.forEach((block, i) => out.set(block, i * hop));
    return out;
  }

  /* Start near `target` whose samples look most like the ones at `next`: a coarse pass
   * over the whole range, then every position around the winner. */
  bestStart(target) {
    const low = Math.max(this.base, target - this.search);
    const high = target + this.search;
    const step = this.coarse;
    const rough = this.scan(low, high, step, step);
    return step === 1 ? rough : this.scan(Math.max(low, rough - step), Math.min(high, rough + step), 1, 1);
  }

  scan(low, high, step, stride) {
    const { input, hop } = this;
    const ref = this.next - this.base;
    let best = low;
    let bestScore = -Infinity;
    for (let start = low; start <= high; start += step) {
      const at = start - this.base;
      let dot = 0;
      let energy = 1e-9;
      for (let i = 0; i < hop; i += stride) {
        const x = input[at + i];
        dot += x * input[ref + i];
        energy += x * x;
      }
      const score = dot / Math.sqrt(energy);
      if (score > bestScore) {
        bestScore = score;
        best = start;
      }
    }
    return best;
  }

  /** Drop input that no later frame can use. */
  discard() {
    const target = Math.round(this.steps * this.hop * this.speed);
    const keep = Math.min(this.next, target - this.search);
    const drop = Math.min(keep - this.base, this.length);
    if (drop <= 0) return;
    this.input.copyWithin(0, drop, this.length);
    this.length -= drop;
    this.base += drop;
  }
}

/** Float32 samples to signed 16-bit little-endian PCM bytes. */
function floatToPcm(samples) {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    view.setInt16(i * 2, Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32768))), true);
  }
  return bytes;
}
