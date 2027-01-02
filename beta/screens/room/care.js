// @ts-check
// 部屋の板のうち、いっしょにいる仲間に関わる3つの頁（2027-01-01）：プレゼント（なかよし度・作る → 渡す・はんこの柄）・アルバム（思い出の絵）・手紙（夜の手紙・昨日の自分から・明日の自分へ）。
// 計算と保存は app/osewa.js（お世話_つなぎ.md）。ここは見せるのと、押した事を渡すだけ。
import { esc, seal, mark, disc, tile, pic, dots, btn } from '../../ui/kit.js';
import { go, hop, ring, fly, mid, after, NA, E_BACK } from '../../ui/move.js';
import { openSheet } from '../../ui/sheet.js';
import { MAIL_MAX } from '../../osewa.js';
import { barHtml, costHtml, ratio, openMat, openSwap } from './sheet.js';
import { inRun } from './rest_bar.js';

const GIFT = { tea: 'hachimitsu', paper: 'binsen', ribbon: 'ribon', stand: 'hankodai' };
/** 素材 m を使うプレゼント（素材の板に出す） @param {any} osewa @param {string} m */
export const giftUses = (osewa, m) => (osewa ? osewa.gifts().filter((g) => g.cost[m]).map((g) => ({ img: GIFT[g.id] || 'okurimono', name: g.name, n: g.cost[m] })) : []);
/** 段ごとに、できるようになる事の絵 */
const STEP = { pair: ['futari', '一緒に作業'], seal: ['hanko_dougu', 'はんこ'], letter: ['tegami', '手紙'], tomorrow: ['asu_tegami', '明日の自分へ'], errand: ['otsukai', 'おつかい'] };
/** はんこの柄（friends.json の seals の id）→ 印 */
const SEAL = { paw: 'niku', letter: 's_letter', moon: 'tuki', gear: 's_gear', flower: 's_flower' };
const sealMark = (id) => mark(SEAL[id] || 'niku');
const dayText = (d) => `${Number(d.slice(5, 7))}月${Number(d.slice(8, 10))}日`;
/** まだできない物を押した時：小さく揺れる */
const shake = (el) => go(el, [{ rotate: '0deg' }, { rotate: '-5deg' }, { rotate: '4deg' }, { rotate: '-3deg' }, { rotate: '0deg' }], { d: 0.34, e: 'ease-in-out' });
/** 書きかけ（閉じても残す。預けたら消す） */
let scrap = /** @type {{ day: string, text: string } | null} */ (null);

/** @param {HTMLElement} el 板 @param {any} app @param {() => void} draw 描き直す @param {(tab: string) => void} show 頁を替える */
export function makeCare(el, app, draw, show) {
  const { osewa, room } = app;
  const q = (s) => /** @type {HTMLElement} */ (el.querySelector(s));
  const frameOnly = (e) => { if (e.target instanceof HTMLImageElement && e.target.closest('.rb-album')) e.target.remove(); };
  el.addEventListener('error', frameOnly, true);
  const face = (id) => `img/face/${id}.webp`;
  const newsOf = (kind) => osewa.news().filter((n) => n.kind === kind).map((n) => n.id);
  const seen = (...kinds) => { const ids = kinds.flatMap(newsOf); if (ids.length) osewa.seen(ids); };

  let want = ''; // 押した、まだ作れないプレゼント
  const lacks = (m, n) => (room.doc().stock[m] || 0) < n;
  /** 段の丸。まだの段は「？」。n＝はじめの n 段だけ・goal＝影にしない段 */
  const steps = (f, n = 9, goal = '') => {
    const v = f.next == null ? 1 : (f.pt - f.from) / (f.next - f.from);
    return `<div class="rb-steps">${osewa.tables.friends.can.slice(0, n).map((k, i) => `<button class="k-push${i < f.stage ? ' is-on' : i === f.stage ? ' is-now' : ''}${k === goal ? ' is-goal' : ''}" data-step="${i}" style="--n:${i === f.stage ? v : 0}" aria-label="${i < f.stage ? STEP[k][1] : '？'}"><i>${i < f.stage ? pic(STEP[k][0]) : '？'}</i></button>`).join('')}</div>`;
  };
  const wrapName = osewa.tables.quest.mats[0].name;
  /** 包み紙の数（押すと、使う物と入手方法）。足りないプレゼントを押した後は「持っている数/要る数」と、ほかの足りない素材も */
  function wrap(gifts) {
    const g = gifts.find((x) => x.id === want && !x.have && !x.canCraft);
    const { wrap: n = 0, ...more } = g?.cost || {};
    const rest = Object.fromEntries(Object.entries(more).filter(([m, k]) => lacks(m, k)));
    const have = room.doc().stock.wrap || 0;
    const few = have < n;
    return `<div class="rb-src"><button class="rb-wrap k-push${few ? ' is-want' : ''}" data-wrap aria-label="${esc(wrapName)} ${have}">${disc('tsutsumigami', { z: 38, color: 'r7' })}<span>${esc(wrapName)}</span><b>${few ? ratio(have, n) : have}</b></button>${costHtml(room, rest)}</div>`;
  }

  function gift() {
    const f = osewa.friend();
    const t = osewa.tables.friends;
    const gifts = osewa.gifts();
    const { seal: today } = osewa.day();
    const open = (s) => (s.stage ? f.stage >= s.stage : f.gifts[s.gift] > 0);
    return `<div class="rb-pal">${disc(face(f.id), { z: 54, color: 'r7', attrs: `aria-label="${esc(f.name)}"`, cls: 'rb-face' }).replace('</div>', `${seal('haato')}</div>`)}${steps(f)}</div>
      ${wrap(gifts)}
      <div class="k-tiles rb-gifts">${gifts.map((g) => {
        const have = g.have > 0;
        const can = have && osewa.canGive(g.id) === 'ok';
        const foot = have || g.canCraft ? '' : barHtml(room, g.cost);
        return tile(GIFT[g.id] || 'okurimono', esc(g.name), { color: have ? 'r7' : 'r4', dim: !have && !g.canCraft, badge: can ? 'haato' : !have && g.canCraft ? 'tasu' : '', foot, attrs: `data-gift="${g.id}" data-do="${have ? 'give' : 'craft'}"` });
      }).join('')}</div>
      ${dots}
      <div class="rb-seals">${t.seals.map((s) => `<div class="${open(s) ? '' : 'is-off'}${s.id === today ? ' is-now' : ''}">${open(s) ? sealMark(s.id) : '？'}</div>`).join('')}</div>`;
  }

  // 絵は初めの控えに入れていない（sw.js の LATER）。一覧は小さい写し・開いた時だけ大きい絵。読めない時（電波なし）は枠だけ残す
  const photo = (m, attrs = '', src = m.thumb, bg = '') => `<button class="k-push" ${attrs}><span${bg && ` style="background-image:url(${bg})"`}><img src="${src}" alt="" draggable="false" loading="lazy" decoding="async"></span>${esc(m.title)}</button>`;
  const album = () => `<div class="rb-album">${osewa.memories().map((m) => photo(m, `data-memo="${m.id}"`)).join('')}<div class="is-next">${mark('niku')}</div></div>`;

  /** まだ1通も無い時：封筒を持った仲間と、いつもらえるか（段の丸と、なかよし度が上がる事2つ＝押すとその場所へ） */
  function noMail(f) {
    const all = osewa.tables.friends.can;
    const up = (to, img, color, name) => `<button class="k-push" data-up="${to}" aria-label="${name}">${disc(img, { z: 58, color })}${seal('haato')}</button>`;
    return `<div class="rb-none"><button class="rb-who k-push" data-who aria-label="${esc(f.name)}">${pic(`img/friend/${f.id}/tegami_a.webp`)}</button>${f.can.includes('letter') ? '' : `<div class="rb-near">${steps(f, all.indexOf('letter') + 1, 'letter')}<div class="rb-do">${up('home', 'futari', 'r2', '一緒に作業')}${up('gift', 'okurimono', 'r4', 'プレゼント')}</div></div>`}</div>`;
  }

  function mail() {
    const f = osewa.friend();
    const { can } = f;
    const row = (a, img, color, name, fresh) => `<button class="k-row k-push" ${a}>${disc(img, { z: 54, color })}<span class="k-name"><b>${name}</b></span>${fresh ? seal('niku') : ''}</button>`;
    const list = [...osewa.mail().map((m) => row(`data-mail="${m.day}"`, 'asu_tegami', 'r4', dayText(m.day), true)), ...osewa.letters().map((l) => row(`data-letter="${l.day}"`, 'tegami', 'r7', dayText(l.day), !l.read))];
    const write = can.includes('tomorrow') ? btn('pen', '書く', 'data-write', 'wide rb-write').replace('</button>', `${osewa.draft() ? `<u aria-label="完了">${mark('ok')}</u>` : ''}</button>`) : '';
    return `<div class="rb-mail">${write}${list.join('')}${list.length ? '' : noMail(f)}</div>`;
  }

  /** 手紙を読む。sign＝書いた仲間（自分からの手紙は無し） */
  function paper(text, sign, day) {
    const s = openSheet(`<div class="rb-paper"><p>${esc(text)}</p>${sign ? `<div>${esc(sign)}<span class="rb-seal">${sealMark(osewa.day(day).seal)}</span></div>` : ''}</div>`, { label: '手紙', cls: 'rb-sheet', ui: 'regime/room/letter' });
    go(s.el.querySelector('.rb-paper'), [{ scale: '1 .3', translate: '0 40px' }, { scale: '1 1', translate: '0 0' }], { o: 0.05, e: E_BACK });
    go(s.el.querySelector('.rb-seal'), [{ scale: 2.2, opacity: 0 }, { scale: 0.92, opacity: 1, offset: 0.7 }, { scale: 1, opacity: 1 }], { d: 0.26, o: 0.24 });
  }

  function write() {
    const day = app.today();
    const now = scrap?.day === day ? scrap.text : osewa.draft();
    const s = openSheet(`<div class="rb-paper"><textarea maxlength="${MAIL_MAX}" placeholder="明日の自分へ" aria-label="明日の自分へ"></textarea></div>${btn('niku', `${esc(osewa.friend().name)}に預ける`, 'data-send', 'wide')}`, { label: '明日の自分へ', cls: 'rb-sheet', ui: 'regime/room/write' });
    const box = /** @type {HTMLTextAreaElement} */ (s.el.querySelector('textarea'));
    box.value = now;
    box.addEventListener('input', () => { scrap = { day, text: box.value }; });
    s.el.querySelector('[data-send]')?.addEventListener('click', () => {
      osewa.write(box.value);
      scrap = null;
      s.close();
      draw();
      hop(q('[data-write] > i'), 0.1, 1.2);
    }, { once: true });
  }

  function craft(b, id) {
    if (!osewa.gifts().find((g) => g.id === id)?.canCraft) { // 足りない：品が揺れて、要る数が上に出る
      want = id;
      draw();
      shake(q(`[data-gift="${id}"] .k-tile-t`));
      q('.rb-src').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      hop(q('.rb-wrap.is-want') || q('.rb-src [data-swap]'), 0.08, 1.14);
      return;
    }
    want = '';
    fly(pic('tsutsumigami'), mid(q('.rb-wrap .k-disc')), mid(b.querySelector('.k-tile-t')), () => {
      if (!osewa.craft(id)) return;
      draw();
      const t = q(`[data-gift="${id}"] .k-tile-t`);
      if (!t) return;
      hop(t);
      ring(mid(t), 70);
    }, 0.36);
  }

  function give(b, id) {
    if (osewa.canGive(id) !== 'ok') { shake(b.querySelector('.k-tile-t')); return; }
    const from = mid(b.querySelector('.k-tile-t'));
    if (osewa.give(id) !== 'ok') return;
    draw();
    const to = q('.rb-face');
    if (!to) return;
    fly(pic(GIFT[id] || 'okurimono'), from, mid(to), () => {
      hop(to, 0, 1.2);
      ring(mid(to), 60);
      const step = q('.rb-steps .is-now') || q('.rb-steps > :last-child');
      if (!step) return;
      for (let i = 0; i < 3; i++) fly(`<div class="rb-heart">${mark('haato')}</div>`, mid(to), mid(step), () => hop(step, 0, 1.2), 0.34 + i * 0.07);
    }, 0.46);
    opened('gift');
  }

  /** ホームへ。流れの途中（休憩）は部屋から出ない */
  const toHome = (b) => { if (inRun(app)) hop(b); else app.go('home'); };

  /** 頁を開いた時：その頁で見える知らせは、見せた事にする */
  function opened(tab) {
    want = '';
    if (tab === 'gift') {
      if (newsOf('stage').length) after(null, () => hop(q(`.rb-steps > :nth-child(${osewa.friend().stage})`), 0.3, 1.35));
      seen('stage');
    } else if (tab === 'album') seen('memory');
    else if (tab === 'mail') seen('letter');
    draw();
  }

  return {
    html: (tab) => (tab === 'gift' ? gift() : tab === 'album' ? album() : mail()),
    /** 赤い印を付ける頁 */
    marks: () => ({ album: newsOf('memory').length > 0, mail: osewa.mail().length > 0 || osewa.letters().some((l) => !l.read) }),
    opened,
    /** @param {HTMLElement} t 押した物 */
    press(t) {
      if (t.closest('.rb-face')) { hop(q('.rb-face'), 0, 1.12); hop(q('.rb-steps .is-now'), 0.1, 1.2); return; }
      const b = /** @type {HTMLElement|null} */ (t.closest('button'));
      if (!b) return;
      const d = b.dataset;
      if (d.gift) { if (d.do === 'give') give(b, d.gift); else craft(b, d.gift); return; }
      if (d.step) { // まだの段は揺れて、今ためている段の輪が弾む
        if (b.matches('.is-on, .is-now')) { hop(b, 0, 1.2); return; }
        shake(b);
        hop(q('.rb-steps .is-now'), 0.12, 1.2);
        return;
      }
      if (d.who !== undefined) { hop(b, 0, 1.06); hop(q('.rb-steps .is-now'), 0.1, 1.2); return; }
      if (d.up === 'gift') { show('gift'); return; }
      if (d.up) { toHome(b); return; }
      if (d.wrap !== undefined) { openMat(room, 'wrap', { name: wrapName, gifts: giftUses(osewa, 'wrap'), foot: `<h3>入手方法</h3>${btn(pic('tab_home'), 'デイリー', 'data-rs="home"', 'wide')}`, press: (b) => { app.wantDaily = !inRun(app); toHome(b); } }); return; }
      if (d.swap) { openSwap(room, '', { goal: d.swap }); return; }
      if (d.memo) {
        const m = osewa.memories().find((x) => x.id === d.memo);
        if (!m) return;
        const s = openSheet(`<div class="rb-album is-one">${photo(m, '', m.img, m.thumb)}</div>`, { label: m.title, cls: 'rb-sheet', ui: 'regime/room/photo' });
        s.el.addEventListener('error', frameOnly, true);
        go(s.el.querySelector('.rb-album'), [{ rotate: '-7deg', scale: 0.8 }, { rotate: '0deg', scale: 1 }], { d: NA, e: E_BACK });
        return;
      }
      if (d.letter) {
        const l = osewa.letters().find((x) => x.day === d.letter);
        if (!l) return;
        paper(l.text, osewa.friend(l.who).name, l.day);
        osewa.read(l.day);
        draw();
        return;
      }
      if (d.mail) {
        const m = osewa.mail().find((x) => x.day === d.mail);
        if (!m) return;
        paper(m.text, '', m.day);
        osewa.got(m.day);
        draw();
        return;
      }
      if (d.write !== undefined) write();
    },
  };
}
