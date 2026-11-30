// @ts-check
// 音の係（SPEC §6-5）。音を鳴らすのはこのファイルだけ。
// AudioContext は1つ・作り直さない・ambient（外の音楽に重ねる）。<audio> は使わない。
// 鳴らす物は先に全部 AudioBuffer にしておき、列で順番に予約する。鳴りっぱなしの音は持たない。
import { makeSoundQ } from '../core/cues.js';

/** @type {AudioContext | null} */
let ctx = null;
/** @type {GainNode | null} */
let gain = null;
const bufs = new Map(); // 名前 → AudioBuffer
const raw = new Map(); // 名前 → ArrayBuffer（まだ読み込んでいない物）
const q = makeSoundQ();
const log = []; // 何を・いつ・その時の state（§7-5-7）
/** 音量（本人 2026-11-30「効果音の音が小さい」）。1＝元の大きさ。100% より上へも上げられる。割れないよう圧縮器を通す */
export const DEFAULT_VOLUME = 1.5;
export const MAX_VOLUME = 2;
let volume = DEFAULT_VOLUME;
let muted = false;
/** @type {DynamicsCompressorNode | null} */
let comp = null;
let decoding = Promise.resolve();

function note(what) {
  log.push({ at: ctx ? Math.round(ctx.currentTime * 100) / 100 : -1, what, state: ctx ? ctx.state : 'none' });
  if (log.length > 200) log.shift();
}

/** 最初のタップ（START など）の中で呼ぶ。2回目からは resume だけ。 */
export function unlock() {
  if (!ctx) {
    try {
      // @ts-ignore Safari 16.4〜
      if (navigator.audioSession) navigator.audioSession.type = 'ambient';
    } catch { /* 無い端末 */ }
    // @ts-ignore 古い Safari
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    gain = ctx.createGain();
    gain.gain.value = muted ? 0 : volume;
    comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 6;
    comp.ratio.value = 12;
    comp.attack.value = 0.002;
    comp.release.value = 0.15;
    gain.connect(comp);
    comp.connect(ctx.destination);
    makeSfx();
    note('create');
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  if (raw.size) decodeAll();
}

/** 戻った時の手当てはこれだけ（§6-5-1） */
export function onVisible() {
  if (ctx && ctx.state !== 'running') { note('resume'); ctx.resume().catch(() => {}); }
}

/** 通信だけ先に済ませる（AudioContext 無しでできる分）。名前 → URL */
export async function prefetch(map) {
  const jobs = [];
  for (const [name, url] of Object.entries(map)) {
    if (bufs.has(name) || raw.has(name)) continue;
    jobs.push(fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null)).then((b) => { if (b) raw.set(name, b); })
      .catch(() => {}));
  }
  await Promise.all(jobs);
}

/** 読み込んだ物を AudioBuffer にする。unlock の後に呼ぶ。 */
export function decodeAll() {
  if (!ctx) return decoding;
  const c = ctx;
  const jobs = [];
  for (const [name, b] of raw) {
    raw.delete(name);
    jobs.push(new Promise((res) => {
      c.decodeAudioData(b.slice(0), (buf) => { bufs.set(name, buf); res(null); }, () => { note(`decode-fail ${name}`); res(null); });
    }));
  }
  decoding = Promise.all([decoding, ...jobs]).then(() => {});
  return decoding;
}

/** @param {{ names: string[], drop: boolean }[]} reqs core/cues.js の soundsFor の結果 */
export function play(reqs) {
  if (!ctx || !gain || !reqs.length) return;
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
  const plan = q.schedule(reqs, ctx.currentTime, (n) => (bufs.has(n) ? bufs.get(n).duration : null));
  for (const p of plan) {
    const src = ctx.createBufferSource();
    src.buffer = bufs.get(p.name);
    src.connect(gain);
    src.start(p.when);
    note(p.name);
  }
}

export function setVolume(v) {
  volume = Math.max(0, Math.min(MAX_VOLUME, Number(v) || 0));
  if (gain) gain.gain.value = muted ? 0 : volume;
}

/** 消音（2026-12-01 右上の音のボタン）。音量の値はそのまま残す */
export function setMute(m) {
  muted = !!m;
  if (gain) gain.gain.value = muted ? 0 : volume;
}

export function has(name) { return bufs.has(name) || raw.has(name); }

export function audioLog() { return log.slice(); }

/** 確かめ用：今の音量と、圧縮器を通しているか */
export function info() { return { volume, muted, compressor: !!comp, max: MAX_VOLUME, gain: gain ? gain.gain.value : null }; }

/** 効果音は通信せずにその場で作る（ピッ・ポーン） */
function makeSfx() {
  if (!ctx) return;
  bufs.set('sfx:pi', tone(1046.5, 0.11, 0.004, 40));
  bufs.set('sfx:pon', tone(1568, 0.55, 0.006, 7, 2093));
}

function tone(freq, dur, attack, decay, freq2 = 0) {
  const c = /** @type {AudioContext} */ (ctx);
  const n = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) {
    const t = i / c.sampleRate;
    const env = Math.min(1, t / attack) * Math.exp(-decay * t) * Math.min(1, (dur - t) / 0.01);
    let v = Math.sin(2 * Math.PI * freq * t);
    if (freq2) v = v * 0.7 + 0.3 * Math.sin(2 * Math.PI * freq2 * t);
    d[i] = v * env * 0.9;
  }
  return buf;
}
