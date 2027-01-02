// @ts-check
// 音の係（SPEC §6-5）。音を鳴らすのはこのファイルだけ。
// AudioContext は1つ・作り直さない・ambient（外の音楽に重ねる）。<audio> は使わない。
// 鳴らす物は先に全部 AudioBuffer にしておき、列で順番に予約する。鳴りっぱなしの音は持たない。
import { makeSoundQ, TTS } from '../core/cues.js';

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
/** 端末の読み上げ（2026-12-02 本人：明日の Google の予定を読む。声が合わなければ設定で切る＝初め入） */
let ttsOn = true;
const SAY_TTS = `say:${TTS}`;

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
  primeTts();
}

/** iPhone は最初の読み上げをタップの中で鳴らさないと、後で鳴らない。音量0の空の文を1回だけ */
let primed = false;
function primeTts() {
  if (primed || !ttsOn || !canTts()) return;
  primed = true;
  try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'ja-JP'; speechSynthesis.speak(u); } catch { /* 無い端末 */ }
}

function canTts() { return typeof speechSynthesis !== 'undefined' && typeof SpeechSynthesisUtterance !== 'undefined'; }

/** 日本語の声（無ければ lang だけ渡して端末に任せる） */
function jaVoice() {
  try { return speechSynthesis.getVoices().find((v) => /^ja/i.test(v.lang)) || null; } catch { return null; }
}

/** 読み上げの長さの見込み（秒）。parts/tomorrow の ttsSec と同じ */
const ttsDur = (text) => 0.4 + [...text].length * 0.17;

function speakAt(text, delaySec) {
  setTimeout(() => {
    if (muted || !ttsOn) return;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP';
      const v = jaVoice();
      if (v) u.voice = v;
      u.volume = Math.min(1, volume);
      speechSynthesis.speak(u);
      note(`tts ${text.length}`);
    } catch { note('tts-fail'); }
  }, Math.max(0, delaySec * 1000));
}

/** 端末の読み上げの入切（設定） */
export function setTts(on) {
  ttsOn = on !== false;
  if (!ttsOn && canTts()) { try { speechSynthesis.cancel(); } catch { /* 無い端末 */ } }
}

/** 戻った時の手当てはこれだけ（§6-5-1） */
export function onVisible() {
  if (ctx && ctx.state !== 'running') { note('resume'); ctx.resume().catch(() => {}); }
}

/** 通信だけ先に済ませる（AudioContext 無しでできる分）。名前 → URL か、中身を返す関数（ports/home_data.js の sound） */
export async function prefetch(map) {
  const jobs = [];
  for (const [name, url] of Object.entries(map)) {
    if (bufs.has(name) || raw.has(name)) continue;
    jobs.push((typeof url === 'function' ? Promise.resolve().then(url) : fetch(url).then((r) => (r.ok ? r.arrayBuffer() : null))).then((b) => { if (b) raw.set(name, b); })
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
  const tts = ttsOn && canTts();
  // 読み上げを切った・できない端末では、日ごとに変わる文だけ外す（決まった文はそのまま鳴らす）
  const rs = reqs.map((r) => ({ ...r, names: r.names.filter((n) => tts || !n.startsWith(SAY_TTS)) }));
  const durOf = (n) => (n.startsWith(SAY_TTS) ? ttsDur(n.slice(SAY_TTS.length)) : bufs.has(n) ? bufs.get(n).duration : null);
  const plan = q.schedule(rs, ctx.currentTime, durOf);
  for (const p of plan) {
    if (p.name.startsWith(SAY_TTS)) { speakAt(p.name.slice(SAY_TTS.length), p.when - ctx.currentTime); continue; }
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
export function info() { return { volume, muted, compressor: !!comp, max: MAX_VOLUME, gain: gain ? gain.gain.value : null, tts: ttsOn && canTts() }; }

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

// ---- 声の確かめ（#/voice・2026-12-08）：既存の流れからは呼ばない ----

/** 今の状態（AudioContext の state・audioSession の種類・読み上げの有無） */
export function state() {
  let session = 'none';
  // @ts-ignore Safari 16.4〜
  try { if (navigator.audioSession) session = String(navigator.audioSession.type); } catch { /* 無い端末 */ }
  return { ctx: ctx ? ctx.state : 'none', session, tts: canTts() };
}

/**
 * audioSession の種類を変える（声の確かめの聞き方の切り分け・2026-12-08）。変えた後の種類を返す（無い端末は 'none'）
 * @param {string} type 'ambient' | 'auto' | 'play-and-record' など
 */
export function setSession(type) {
  // @ts-ignore Safari 16.4〜
  try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { /* 無い端末・受け付けない種類 */ }
  return state().session;
}

/** audioSession を ambient に戻す（聞き取りの後に種類が変わっていた時） */
export function reAmbient() { setSession('ambient'); }

/** 効果音を1つ（ポーン）。タップの中で呼ぶ */
export function beep() {
  unlock();
  play([{ names: ['sfx:pon'], drop: false }]);
}

/**
 * その場で読み上げる（消音・読み上げ切の設定に関わらず。確かめ用）。タップの中で呼ぶ
 * @param {string} text @param {{ start?: () => void, end?: () => void, error?: (name: string) => void }} on
 */
export function say(text, on = {}, name = '') {
  if (!canTts()) { on.error?.('no-tts'); return; }
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    const list = jaVoices();
    const v = list.find((x) => x.name === name) || list[0] || null;
    if (v) u.voice = v;
    u.volume = 1;
    u.onstart = () => on.start?.();
    u.onend = () => on.end?.();
    u.onerror = (e) => on.error?.(String(/** @type {any} */ (e).error || 'error'));
    speechSynthesis.speak(u);
    note(`say ${text.length}`);
  } catch (e) { on.error?.(String(/** @type {any} */ (e)?.name || 'fail')); }
}

const FEMALE = /kyoko|o-?ren|haruka|ayumi|nanami|mizuki|sayaka|female|女性/i;
const MALE = /otoya|hattori|ichiro|keita|daichi|male|男性/i;
/** 日本語の声の一覧（女性の声を前に。確かめ用。既存の読み上げの声は jaVoice のまま） */
function jaVoices() {
  let all = [];
  try { all = speechSynthesis.getVoices().filter((v) => /^ja/i.test(v.lang)); } catch { return []; }
  const rank = (v) => (FEMALE.test(v.name) ? 0 : MALE.test(v.name) ? 2 : 1);
  return all.sort((a, b) => rank(a) - rank(b));
}

/** 日本語の声の名前の一覧（女性を前に） */
export function voiceNames() { return jaVoices().map((v) => v.name); }

/**
 * 前もって作った声のファイル（data/himari）を効果音と同じ道（AudioBuffer → 音量 → 圧縮器）で1つ鳴らす。
 * タップの中で呼ぶ（unlock もここでする）。読み込みが済んでいなければ読み込んでから鳴らす。確かめ用（2026-12-08 ひまり）
 * @param {string} name @param {string} url
 * @param {{ start?: (sec: number) => void, end?: () => void, error?: (why: string) => void }} on
 */
export function playFile(name, url, on = {}) {
  unlock();
  const c = ctx;
  const g = gain;
  if (!c || !g) { on.error?.('no-ctx'); return; }
  const go = () => {
    const buf = bufs.get(name);
    if (!buf) { on.error?.('no-buf'); return; }
    if (c.state !== 'running') c.resume().catch(() => {});
    const src = c.createBufferSource();
    src.buffer = buf;
    src.connect(g);
    src.onended = () => on.end?.();
    src.start();
    note(name);
    on.start?.(buf.duration);
  };
  if (bufs.has(name)) go();
  else prefetch({ [name]: url }).then(() => decodeAll()).then(go);
}
