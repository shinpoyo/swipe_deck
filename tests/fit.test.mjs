import test from 'node:test';
import assert from 'node:assert/strict';
import { bestFit } from '../js/ui/fit.js';

const RATIO = 88 / 63;
const fits = (n, W, H, { cols, w }, gx = 8, gy = 8) => {
  const rows = Math.ceil(n / cols);
  return cols * w + (cols - 1) * gx <= W + 0.5 && rows * w * RATIO + (rows - 1) * gy <= H + 0.5;
};

test('bestFit: どの枚数・画面でもはみ出さずに収まる', () => {
  for (const n of [1, 3, 6, 10, 14]) {
    for (const [W, H] of [[343, 250], [358, 330], [450, 560], [300, 160]]) {
      const r = bestFit(n, W, H);
      assert.ok(r.w > 0, `${n} 枚 ${W}x${H}`);
      assert.ok(fits(n, W, H, r), `${n} 枚 ${W}x${H} → ${r.cols} 列 ${r.w}px`);
    }
  }
});

test('bestFit: 6 枚はスマホでふつう 3 列 2 段', () => {
  assert.equal(bestFit(6, 358, 330).cols, 3);
});

test('bestFit: 大きい画面で幅の上限に当たっても 3 列を選ぶ', () => {
  const r = bestFit(6, 450, 800, { maxW: 124 });
  assert.equal(r.w, 124);
  assert.equal(r.cols, 3);
});

test('bestFit: 列数の上限と下限を守る', () => {
  const r = bestFit(3, 343, 120, { minCols: 3, maxCols: 3, extraH: 22 });
  assert.equal(r.cols, 3);
  assert.ok(r.w * RATIO + 22 <= 120.5);
});
