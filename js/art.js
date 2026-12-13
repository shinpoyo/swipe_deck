// カード・ライバルの写真表示
// 実写風プロフィール写真（assets/cards/*.webp, assets/cpus/*.webp）を <img> として描画する。
// import.meta.url から相対解決するため、ルート・サブパス・tools/ どのページからも同じように読める。

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

export function assetURL(rel) {
  try {
    return new URL(`../${rel}`, import.meta.url).href;
  } catch {
    return rel;
  }
}

/**
 * プロフィール写真 HTML を返す
 * @param {{img:string, pos?:string, alt?:string}} art
 * @param {{eager?:boolean, cls?:string}} [opts]
 */
export function photoHTML(art, opts = {}) {
  if (!art || !art.img) return '';
  const src = assetURL(art.img);
  const pos = art.pos || '50% 18%';
  const loading = opts.eager ? 'eager' : 'lazy';
  const cls = opts.cls ? `photo ${opts.cls}` : 'photo';
  return `<img class="${cls}" src="${esc(src)}" alt="${esc(art.alt || '')}" style="object-position:${esc(pos)}" loading="${loading}" decoding="async" draggable="false">`;
}

