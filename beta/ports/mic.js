// @ts-check
// マイクの係（2026-12-08 声の確かめ #/voice）。聞き取りはこのファイルだけ。
// ボタンを押した時に1回だけ聞く（連続で聞かない）。無い端末・権限拒否でも落とさず、名前で返す。
// audioSession の種類を変えるのは audio.js の setSession（ここからは呼ぶだけ）。
import { setSession, state } from './audio.js';

/** @returns {any} SpeechRecognition の作り手（無ければ null） */
function maker() {
  if (typeof window === 'undefined') return null;
  // @ts-ignore Safari は webkit 付き
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

/** 聞き取りが使えるか */
export function micSupported() { return !!maker(); }

/**
 * 1回聞く。
 * @param {{ start?: () => void, text?: (t: string, final: boolean) => void,
 *   error?: (name: string) => void, end?: (how?: string) => void, limitMs?: number,
 *   session?: string, begin?: (s: { before: string, set: string, after: string }) => void }} on
 *   session＝start の直前にする audioSession の種類（無ければ変えない）。begin＝start の前と後の種類
 * @returns {{ stop: () => void }}
 */
export function listen(on = {}) {
  const R = maker();
  let ended = false;
  let timer = 0;
  /** @type {any} */
  let rec = null;
  /** @param {string} how onend＝終わりの知らせ・limit＝上限で止めた・fail＝作れず／始められず */
  const finish = (how) => { if (ended) return; ended = true; clearTimeout(timer); on.end?.(how); };
  if (!R) { on.error?.('no-api'); finish('fail'); return { stop() {} }; }
  try {
    rec = new R();
    rec.lang = 'ja-JP';
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onstart = () => on.start?.();
    rec.onresult = (e) => {
      let t = '';
      let fin = false;
      for (let i = 0; i < e.results.length; i++) {
        t += e.results[i][0]?.transcript || '';
        if (e.results[i].isFinal) fin = true;
      }
      on.text?.(t, fin);
    };
    rec.onerror = (e) => on.error?.(String(e?.error || 'error'));
    rec.onend = () => finish('onend');
    const before = state().session;
    const set = on.session ? setSession(on.session) : before;
    rec.start();
    on.begin?.({ before, set, after: state().session });
    // 終わりの知らせが来ない端末の手当て（上限で止める）
    timer = Number(setTimeout(() => { try { rec.stop(); } catch { /* もう止まっている */ } setTimeout(() => finish('limit'), 1500); }, on.limitMs || 15000));
  } catch (e) {
    on.error?.(String(/** @type {any} */ (e)?.name || 'fail'));
    finish('fail');
  }
  return {
    stop() { try { rec?.stop(); } catch { /* もう止まっている */ } },
  };
}

/**
 * 先にマイクの許可を取る（getUserMedia）。取れたらトラックをすぐ止める。落とさず名前で返す
 * @returns {Promise<{ ok: boolean, err: string }>}
 */
export async function permit() {
  const md = typeof navigator !== 'undefined' ? navigator.mediaDevices : undefined;
  if (!md?.getUserMedia) return { ok: false, err: 'no-gum' };
  try {
    const st = await md.getUserMedia({ audio: true });
    st.getTracks().forEach((t) => t.stop());
    return { ok: true, err: '' };
  } catch (e) {
    return { ok: false, err: String(/** @type {any} */ (e)?.name || 'fail') };
  }
}
