// 画面で使う小さなアイコン（24×24、色は currentColor）

const S = (d, extra = '') =>
  `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false"${extra}>${d}</svg>`;
// 線の太さは w で変えられる（同じ属性を 2 回書くと最初のほうが勝ってしまうため、ここで 1 回だけ出す）
const sw = (w) => `fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const st = sw(2.2);

export const ICON = {
  sword: S(`<path ${st} d="M14.5 4.5 20 4l-.5 5.5L9 20l-3-3Z"/><path ${st} d="m5 13 6 6M3.5 20.5l2-2"/>`),
  shield: S(`<path fill="currentColor" d="M12 2.5 20 5.5v6c0 5-3.4 8.6-8 10-4.6-1.4-8-5-8-10v-6Z"/>`),
  heart: S(`<path fill="currentColor" d="M12 21s-8.5-5.2-8.5-11.2A4.8 4.8 0 0 1 12 6.6a4.8 4.8 0 0 1 8.5 3.2C20.5 15.8 12 21 12 21Z"/>`),
  star: S(`<path fill="currentColor" d="m12 2.5 2.9 6 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.2 1.3-6.6L2.5 9.3l6.6-.8Z"/>`),
  x: S(`<path ${sw(3)} d="M6 6l12 12M18 6 6 18"/>`),
  undo: S(`<path ${st} d="M9 14 4 9l5-5"/><path ${st} d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>`),
  grid: S(`<rect ${st} x="4" y="4" width="7" height="7" rx="2"/><rect ${st} x="13" y="4" width="7" height="7" rx="2"/><rect ${st} x="4" y="13" width="7" height="7" rx="2"/><rect ${st} x="13" y="13" width="7" height="7" rx="2"/>`),
  menu: S(`<path ${st} d="M4 7h16M4 12h16M4 17h16"/>`),
  back: S(`<path ${sw(2.6)} d="M15 5l-7 7 7 7"/>`),
  close: S(`<path ${sw(2.6)} d="M6 6l12 12M18 6 6 18"/>`),
  info: S(`<circle ${st} cx="12" cy="12" r="9"/><path ${st} d="M12 11v6"/><circle fill="currentColor" cx="12" cy="7.6" r="1.4"/>`),
  gear: S(`<circle ${st} cx="12" cy="12" r="3.2"/><path ${st} d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/>`),
  soundOn: S(`<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4Z"/><path ${st} d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/>`),
  soundOff: S(`<path fill="currentColor" d="M4 9h4l5-4v14l-5-4H4Z"/><path ${st} d="m16.5 9.5 5 5M21.5 9.5l-5 5"/>`),
  fast: S(`<path fill="currentColor" d="M3 6l8 6-8 6Zm9 0 8 6-8 6Z"/>`),
  flag: S(`<path ${st} d="M5 21V4"/><path fill="currentColor" d="M5 4h12l-2.5 4L17 12H5Z"/>`),
  lock: S(`<rect fill="currentColor" x="5" y="10.5" width="14" height="10" rx="2.5"/><path ${st} d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>`),
  check: S(`<path ${sw(3)} d="m5 12.5 4.5 4.5L19 7.5"/>`),
  verified: S(`<path fill="currentColor" d="M12 2l2.4 1.6 2.9-.2 1.2 2.6 2.5 1.5-.4 2.9 1.4 2.5-1.4 2.5.4 2.9-2.5 1.5-1.2 2.6-2.9-.2L12 22l-2.4-1.6-2.9.2-1.2-2.6L3 16.5l.4-2.9L2 11.1l1.4-2.5L3 5.7l2.5-1.5 1.2-2.6 2.9.2Z"/><path d="m8.5 12.2 2.3 2.3 4.8-5" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`),
  pin: S(`<path ${st} d="M12 21s-6.5-5.6-6.5-10.5a6.5 6.5 0 1 1 13 0C18.5 15.4 12 21 12 21Z"/><circle cx="12" cy="10.5" r="2.2" fill="currentColor"/>`),
  briefcase: S(`<rect ${st} x="3.5" y="7.5" width="17" height="12" rx="2.5"/><path ${st} d="M8.5 7.5V5.8A1.8 1.8 0 0 1 10.3 4h3.4a1.8 1.8 0 0 1 1.8 1.8v1.7"/>`),
  sparkle: S(`<path fill="currentColor" d="M12 2.5 14.3 9l6.7 3-6.7 3L12 21.5 9.7 15 3 12l6.7-3Z"/>`),
  deck: S(`<rect ${st} x="6" y="3.5" width="12" height="17" rx="2.5"/><path ${st} d="M3.5 7v11.5M20.5 7v11.5"/>`),
  trophy: S(`<path fill="currentColor" d="M7 3h10v5a5 5 0 0 1-10 0Z"/><path ${st} d="M7 5H4v1.5A3.5 3.5 0 0 0 7.5 10M17 5h3v1.5a3.5 3.5 0 0 1-3.5 3.5M12 13v4M8 21h8M9.5 17h5v4h-5Z"/>`),
  save: S(`<path ${st} d="M5 4h11l3 3v13H5Z"/><path ${st} d="M8 4v5h7V4M8 20v-6h8v6"/>`),
  play: S(`<path fill="currentColor" d="M7 4.5v15l12-7.5Z"/>`),
  book: S(`<path ${st} d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5Z"/><path ${st} d="M4 20.5A2.5 2.5 0 0 0 6.5 23H20v-5"/>`),
  question: S(`<circle ${st} cx="12" cy="12" r="9"/><path ${st} d="M9.5 9.5a2.6 2.6 0 1 1 3.6 2.4c-.7.3-1.1.9-1.1 1.6v.5"/><circle fill="currentColor" cx="12" cy="17" r="1.3"/>`),
  trash: S(`<path ${st} d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13"/>`),
  swap: S(`<path ${st} d="M7 4 3 8l4 4M3 8h13M17 12l4 4-4 4M21 16H8"/>`),
};
