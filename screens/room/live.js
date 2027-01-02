// @ts-check
// 部屋のリュズ：作った家具のそばへ歩いて行って過ごす（2027-01-01）。行き先は家具の今の置き場所から出す＝動かせばついて来る。
// 立つ時の絵は img/ryuz/：歩く＝move・本を読む＝study・ほか＝common。rest のある家具（ベッド・ソファ）では、着いたら乗って寝る・座る（nap.js）。
// 言葉＝data/ryuz.json の room・at（家具ごと）・nap（寝言）・wake（起きた時）。
import { boxOf, zOf, pickStay } from '../../core/room.js';
import { pickOther } from '../../core/ryuz.js';

const STAY = [22000, 38000];
const REST = { sleep: [60000, 100000], sit: [40000, 65000] }; // 乗っている長さ
const HUSH = { sleep: [26000, 48000], sit: [16000, 28000] };  // 乗っている間の一言の間
const WALK_MS = 9000; // 部屋の端から端まで歩く時間
const STEP = { walk: { name: '移動' }, study: { pomo: { phase: 'work' } }, common: null };
const SAY_W = 104;    // 吹き出しの幅の半分（px）

/** 家具のそばで立つ所（足元の真ん中） */
export function spotOf(p, at) {
  const half = ((p.box[2] - p.box[0]) * p.w) / 2;
  if (p.on === 'flat') return { x: at.x, y: at.y - 0.085 };
  const side = at.x > 0.5 ? -1 : 1;
  const c = (v, a, b) => Math.min(b, Math.max(a, v));
  return { x: c(at.x + side * (half + 0.07), 0.12, 0.88), y: c(at.y + 0.03, 0.56, 0.96) };
}

/**
 * @param {HTMLElement} el 絵の箱（.rm-rz） @param {HTMLElement} stage
 * @param {{ perch: any, nap: any, ratio: number[], home: number[], night: () => boolean, spots: () => { p: any, at: any }[], words: any }} o perch＝ryuz/perch.js の返り値・nap＝nap.js・spots＝作ってある家具
 */
export function makeLive(el, stage, o) {
  let at = { x: o.home[0], y: o.home[1] };
  let now = '';
  let timer = 0;
  let gone = false;
  /** @type {any} 乗っている家具 */
  let on = null;
  const gap = (g) => g[0] + Math.random() * (g[1] - g[0]);
  const wait = (ms, fn) => { clearTimeout(timer); timer = window.setTimeout(() => { if (!gone) fn(); }, ms); };
  const sayAt = (x) => {
    const w = stage.clientWidth;
    const mid = x * w;
    el.style.setProperty('--say-dx', `${Math.round(Math.min(w - SAY_W - 6, Math.max(SAY_W + 6, mid)) - mid)}px`);
  };
  const place = (ms) => {
    el.style.transition = ms ? `left ${ms}ms linear, bottom ${ms}ms linear` : '';
    el.style.left = `calc(${at.x * 100}% - var(--rz-fig) / 2)`;
    el.style.bottom = `${(1 - at.y - 0.01) * 100}%`;
    sayAt(at.x);
  };
  const whereOf = (p) => o.spots().find((s) => s.p.id === p.id)?.at;
  /** 乗っている間：絵は家具の中。ここは吹き出しだけを頭の上へ合わせる */
  const overHead = () => {
    const w = whereOf(on);
    if (!w) return;
    const b = boxOf(on, w, o.ratio);
    const x = (b.left + on.rest.head[0] * b.width) / 100;
    const y = b.top + on.rest.head[1] * b.width * (o.ratio[0] / o.ratio[1]);
    el.style.transition = '';
    el.style.left = `calc(${x * 100}% - var(--rz-fig) / 2)`;
    el.style.bottom = `calc(${100 - y}% - var(--rz-fig))`;
    sayAt(x);
  };
  const talkKey = (id) => (o.words.at?.[id] ? `at:${id}` : 'room');
  function stay() {
    el.style.transition = '';
    el.style.zIndex = String(zOf('', at.y));
    el.classList.remove('is-left');
    o.perch.turn(now === 'shelf' ? STEP.study : STEP.common, talkKey(now));
    wait(gap(STAY), next);
  }
  /** 家具に乗る（寝る・座る） */
  function ride(p) {
    on = p;
    const { as } = p.rest;
    el.classList.remove('is-left');
    el.classList.add('is-rest');
    el.style.zIndex = '300'; // 吹き出しだけなので、いつも前
    o.nap.show(p);
    overHead();
    o.perch.turn(STEP.common, as === 'sleep' ? 'nap' : talkKey(p.id));
    o.perch.quiet(HUSH[as]);
    wait(gap(REST[as]), () => { down(); next(); });
  }
  /** 家具から下りて、そばに立つ */
  function down() {
    if (!on) return;
    const w = whereOf(on);
    if (w) at = spotOf(on, w);
    on = null;
    o.nap.hide();
    o.perch.quiet(null);
    el.classList.remove('is-rest');
    place(0);
    el.animate([{ opacity: 0 }, { opacity: 1 }], 260);
  }
  function go(s) {
    now = s.p.id;
    o.nap.load(s.p);
    const arrive = () => { if (o.nap.ready(s.p) && whereOf(s.p)) ride(s.p); else stay(); };
    const to = spotOf(s.p, s.at);
    const far = Math.hypot(to.x - at.x, to.y - at.y);
    if (far < 0.04) { at = to; place(0); stay(); if (s.p.rest) wait(1200, arrive); return; }
    const ms = Math.max(900, far * WALK_MS);
    el.classList.toggle('is-left', to.x < at.x);
    el.style.zIndex = String(Math.max(zOf('', at.y), zOf('', to.y)));
    o.perch.turn(STEP.walk, 'none');
    at = to;
    place(ms);
    wait(ms, arrive);
  }
  function next() {
    const s = pickStay(o.spots().filter((x) => x.p.on !== 'wall' && x.p.id !== now), o.night(), Math.random);
    if (s) go(s); else stay();
  }
  /** 今いる所で止まって立つ（乗っていれば下りる）→ 一言 */
  function call(text, ms) {
    if (on) down();
    else { // 歩いている途中なら、その場で
      const r = stage.getBoundingClientRect();
      const b = el.getBoundingClientRect();
      at = { x: (b.left + b.width / 2 - r.left) / r.width, y: 1 - (r.bottom - b.bottom) / r.height - 0.01 };
      place(0);
    }
    stay();
    if (text) o.perch.ready().then(() => { if (!gone) o.perch.say(text, ms); });
  }
  place(0);
  el.style.zIndex = String(zOf('', at.y));
  o.spots().forEach((s) => o.nap.load(s.p));
  wait(14000, next);
  return {
    /** この家具のそばへ（作った・動かした時）。乗っている間は、ほかの家具を動かしても起きない */
    visit(p, where, after = 0) { if (on) { overHead(); return; } wait(after, () => { if (p.on !== 'wall') go({ p, at: where }); }); },
    call,
    /** 押された：寝ていれば起きる・座っていれば一言 */
    poke() {
      if (!on) return;
      if (on.rest.as === 'sleep') call(pickOther(o.words.wake, undefined, Math.random), 5000);
      else o.perch.say(pickOther(o.words.at?.[on.id], undefined, Math.random));
    },
    /** 大きさ・置き場所が変わった */
    fit() { if (on) overHead(); else place(0); },
    /** 置き場所だけ変わった（歩いている途中は触らない） */
    follow() { if (on) overHead(); },
    stop() { gone = true; clearTimeout(timer); o.nap.hide(); },
  };
}
