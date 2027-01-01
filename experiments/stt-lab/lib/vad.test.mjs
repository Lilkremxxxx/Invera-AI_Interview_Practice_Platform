import test from 'node:test';
import assert from 'node:assert/strict';
import { FRAME, Segmenter } from './vad.mjs';

// 512 samples at 16 kHz is 32 ms per frame, so 16 silent frames (512 ms) close a segment.
const run = (...parts) => {
  const segmenter = new Segmenter();
  return parts.flatMap(([p, frames]) => Array(frames).fill(p)).map((p) => segmenter.push(p)).filter(Boolean);
};

test('end of speech is the first silent frame, and the segment closes 500 ms later', () => {
  assert.deepEqual(run([0, 10], [0.9, 50], [0, 40]), [{ start: 10 * FRAME, end: 60 * FRAME, closedAt: 76 * FRAME }]);
});

test('a short pause and the grey zone between the two thresholds do not split speech', () => {
  const segments = run([0.9, 20], [0, 10], [0.9, 20], [0.4, 30], [0.9, 5], [0, 20]);
  assert.equal(segments.length, 1);
  assert.equal(segments[0].end, 85 * FRAME);
});

test('blips are dropped and long speech is cut at 20 s', () => {
  assert.deepEqual(run([0.9, 3], [0, 30]), []);
  const segments = run([0.9, 700], [0, 20]);
  assert.deepEqual(segments.map((s) => [s.start / FRAME, s.end / FRAME]), [[0, 625], [625, 700]]);
});
