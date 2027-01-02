// @ts-check
// 新しい見た目の共通の部品（2027-01-01・見た目は theme/parts.css）。画面はこの関数で作り、丸ボタンや台を自分で持たない。
//   mb(印, 属性, class)＝丸いボタン ・ btn(印か絵, 字, 属性, class)＝左に黄色い丸のある長いボタン（wide・big・s・cr）
//   pic(絵)＝img/icon の絵 ・ disc(絵, { z, color, n })＝丸い台 ・ tile(絵, 名前, { color, attrs, dim, badge })＝札
//   seal(印)＝赤い小さい印 ・ say(文)＝吹き出し ・ dots＝点線 ・ sew＝縫い目
import { mark, face } from '../icons/marks.js';

export { mark, face };
export const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export const H = (html) => {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return /** @type {HTMLElement} */ (t.content.firstElementChild);
};

export const sew = '<i class="k-sew" aria-hidden="true"></i>';
export const dots = '<div class="k-dots" aria-hidden="true"></div>';
/** 絵（アイコン）。/ を含む時は、その住所の絵 */
export const pic = (name) => `<img src="${name.includes('/') ? name : `img/icon/${name}.webp`}" alt="" draggable="false" decoding="async">`;
export const mb = (m, attrs = '', cls = '') => `<button class="k-mb k-push ${cls}" ${attrs}>${face(m)}</button>`;
/** inner＝黄色い丸の中（印の名前か、pic(…) の字） */
export const btn = (inner, label, attrs = '', cls = '') => `<button class="k-btn k-push ${cls}" ${attrs}><i>${face(inner) || inner}</i><span>${label}</span></button>`;
export const seal = (m = 'niku', cls = '') => `<i class="k-seal ${cls}">${mark(m)}</i>`;
/** color＝'r1'〜'r7'・'c1'〜'c17'・'surface' など親の変数の名前（--c- の後） */
export const disc = (name, { z = 56, color = 'r1', n, attrs = '', cls = '' } = /** @type {any} */ ({})) => `<div class="k-disc ${cls}" style="--z:${z}px;--b:var(--c-${color})" ${attrs}>${face(name) || pic(name)}${n === undefined ? '' : `<b>${n}</b>`}</div>`;
export const tile = (name, label, { color = 'r1', attrs = '', dim = false, badge = '', foot = '' } = {}) => `<button class="k-tile k-push${dim ? ' is-dim' : ''}" ${attrs}><span class="k-tile-t" style="--b:var(--c-${color})">${pic(name)}</span>${badge ? seal(badge) : ''}${label}${foot}</button>`;
export const say = (text, cls = '') => `<div class="k-say ${cls}">${text}</div>`;

export { minText } from '../screens/fmt.js';

/**
 * 前の版の枠が開いたまま、中身だけ新しい版に替わった時（sw の入れ替わり）：新しい画面は前の枠では崩れるので、1回だけ開き直す。
 * 動いている流れは開き直しても続く（session.restoreSaved）。
 */
function needShell() {
  if (document.querySelector('meta[name="regime-ui"]')) return;
  try {
    if (sessionStorage.getItem('regime.ui2')) return;
    sessionStorage.setItem('regime.ui2', '1');
  } catch { return; }
  location.reload();
}
if (typeof document !== 'undefined') needShell();
