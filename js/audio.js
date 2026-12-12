// 効果音（Web Audio でその場で鳴らす。音声ファイルは使わない）

let ctx = null;
let master = null;
let enabled = true;
let noiseBuf = null;

export function setSound(on) {
  enabled = !!on;
}

/** 最初のタップで呼ぶ（ブラウザは操作のあとでないと音を出せない） */
export function unlock() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.42;
    master.connect(ctx.destination);
    const len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  } catch {
    ctx = null;
  }
}

function tone(f, t, dur, { type = 'sine', vol = 0.22, to = 0, attack = 0.006 } = {}) {
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function noise(t, dur, { vol = 0.2, f = 1400, to = 0, q = 0.9, type = 'bandpass' } = {}) {
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  const flt = ctx.createBiquadFilter();
  flt.type = type;
  flt.frequency.setValueAtTime(f, t);
  if (to) flt.frequency.exponentialRampToValueAtTime(to, t + dur);
  flt.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(flt).connect(g).connect(master);
  s.start(t);
  s.stop(t + dur + 0.02);
}

const notes = (t, list, step, o) => list.forEach((f, i) => tone(f, t + i * step, o.dur ?? step * 2.2, o));

const CHAIN_SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760, 2093];

/** 効果音を鳴らす */
export function sfx(name, step = 0) {
  if (!enabled || !ctx || ctx.state !== 'running') return;
  const t = ctx.currentTime + 0.01;
  switch (name) {
    case 'tap': tone(880, t, 0.05, { type: 'triangle', vol: 0.12 }); break;
    case 'select': tone(660, t, 0.07, { type: 'triangle', vol: 0.16, to: 990 }); break;
    case 'swipe': noise(t, 0.18, { vol: 0.16, f: 700, to: 2600 }); break;
    case 'like':
      noise(t, 0.14, { vol: 0.12, f: 900, to: 2600 });
      notes(t + 0.03, [784, 1175], 0.07, { type: 'triangle', vol: 0.2 });
      break;
    case 'nope':
      noise(t, 0.16, { vol: 0.12, f: 1600, to: 500 });
      tone(330, t + 0.02, 0.14, { type: 'triangle', vol: 0.16, to: 220 });
      break;
    case 'super':
      notes(t, [784, 988, 1175, 1568, 1976], 0.055, { type: 'triangle', vol: 0.18, dur: 0.22 });
      notes(t + 0.05, [1568, 2349], 0.08, { type: 'sine', vol: 0.08, dur: 0.4 });
      break;
    case 'undo': tone(700, t, 0.12, { type: 'triangle', vol: 0.15, to: 420 }); break;
    case 'flip': noise(t, 0.08, { vol: 0.1, f: 2400, q: 1.4 }); break;
    case 'rare':
      notes(t, [1047, 1319, 1568, 2093], 0.06, { type: 'sine', vol: 0.16, dur: 0.3 });
      break;
    case 'draw': noise(t, 0.07, { vol: 0.09, f: 3000, q: 1.2 }); break;
    case 'play':
      tone(220, t, 0.12, { type: 'sine', vol: 0.3, to: 110 });
      noise(t, 0.08, { vol: 0.08, f: 1200 });
      break;
    case 'spell':
      notes(t, [660, 880, 1320], 0.05, { type: 'sine', vol: 0.14, dur: 0.2 });
      break;
    case 'hit':
      noise(t, 0.12, { vol: 0.26, f: 900, to: 300, q: 0.7 });
      tone(160, t, 0.12, { type: 'square', vol: 0.08, to: 70 });
      break;
    case 'hero':
      noise(t, 0.2, { vol: 0.3, f: 600, to: 150, q: 0.6 });
      tone(120, t, 0.2, { type: 'sine', vol: 0.3, to: 50 });
      break;
    case 'block': tone(1400, t, 0.12, { type: 'square', vol: 0.06, to: 1800 }); break;
    case 'heal': notes(t, [660, 990, 1320], 0.06, { type: 'sine', vol: 0.12 }); break;
    case 'buff': {
      const f = CHAIN_SCALE[Math.min(CHAIN_SCALE.length - 1, Math.max(0, step))];
      notes(t, [f, f * 1.5], 0.055, { type: 'triangle', vol: 0.14 });
      break;
    }
    case 'chain': {
      const idx = Math.min(CHAIN_SCALE.length - 1, Math.max(0, step - 1));
      const f = CHAIN_SCALE[idx];
      tone(f, t, 0.11, { type: 'triangle', vol: 0.16 });
      tone(f * 1.5, t + 0.045, 0.14, { type: 'sine', vol: 0.12 });
      break;
    }
    case 'freeze': notes(t, [2093, 1760, 2349], 0.04, { type: 'sine', vol: 0.08, dur: 0.2 }); break;
    case 'death':
      noise(t, 0.25, { vol: 0.16, f: 1400, to: 200 });
      tone(300, t, 0.25, { type: 'triangle', vol: 0.12, to: 90 });
      break;
    case 'turn': notes(t, [784, 1047], 0.09, { type: 'triangle', vol: 0.16, dur: 0.25 }); break;
    case 'error': tone(196, t, 0.16, { type: 'square', vol: 0.07 }); break;
    case 'win':
      notes(t, [523, 659, 784, 1047], 0.11, { type: 'triangle', vol: 0.2, dur: 0.3 });
      notes(t + 0.46, [784, 1047, 1319], 0.0, { type: 'triangle', vol: 0.14, dur: 0.7 });
      break;
    case 'lose': notes(t, [392, 330, 262, 196], 0.16, { type: 'triangle', vol: 0.16, dur: 0.35 }); break;
    case 'unlock': notes(t, [880, 1109, 1319, 1760], 0.07, { type: 'triangle', vol: 0.16, dur: 0.3 }); break;
    default: break;
  }
}
