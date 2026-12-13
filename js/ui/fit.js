// カードの並びを「スクロールなしで箱に収まる一番大きいサイズ」に合わせる
// （スマホで 1 画面に収めるため。列の数とカードの幅を箱の大きさから決める）

const RATIO = 88 / 63; // カードの縦横比（.card の aspect-ratio と同じ）

// 箱の幅 W・高さ H に n 枚を並べるときの列数とカード幅を求める
export function bestFit(n, W, H, { gapX = 8, gapY = 8, extraH = 0, maxW = 132, minCols = 1, maxCols = n } = {}) {
  let best = { cols: Math.max(1, minCols), w: 0 };
  if (n <= 0 || W <= 0 || H <= 0) return best;
  for (let c = Math.max(1, minCols); c <= Math.max(1, maxCols); c++) {
    const rows = Math.ceil(n / c);
    const byW = (W - (c - 1) * gapX) / c;
    const byH = ((H - (rows - 1) * gapY) / rows - extraH) / RATIO;
    const w = Math.floor(Math.min(byW, byH, maxW));
    // 同じ大きさなら 3 列に近い並びを選ぶ（大きい画面で 2 列や 6 列にならないように）
    if (w > best.w || (w === best.w && Math.abs(c - 3) < Math.abs(best.cols - 3))) best = { cols: c, w };
  }
  return best;
}

// grid 要素を箱いっぱいに収める。箱の大きさが変わるたびに計算しなおす
// 戻り値の refit() は中身を描きかえたあとに呼ぶ。stop() で監視をやめる
export function fitGrid(grid, opts = {}) {
  const apply = () => {
    const n = grid.children.length;
    const cs = getComputedStyle(grid);
    const padX = parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight);
    const padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const W = grid.clientWidth - padX;
    const H = grid.clientHeight - padY;
    const { cols, w } = bestFit(n, W, H, opts);
    if (w <= 0) return;
    grid.style.gridTemplateColumns = `repeat(${cols}, ${w}px)`;
  };
  let ro = null;
  if (typeof ResizeObserver === 'function') {
    ro = new ResizeObserver(() => apply());
    ro.observe(grid);
  } else {
    window.addEventListener('resize', apply);
  }
  apply();
  return {
    refit: apply,
    stop() {
      if (ro) ro.disconnect();
      else window.removeEventListener('resize', apply);
    },
  };
}
