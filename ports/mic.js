// @ts-check
// マイクの係（2026-12-08 声の確かめ #/voice）。聞き取りはこのファイルだけ。
// ボタンを押した時に1回だけ聞く（連続で聞かない）。無い端末・権限拒否でも落とさず、名前で返す。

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
 *   error?: (name: string) => void, end?: () => void, limitMs?: number }} on
 * @returns {{ stop: () => void }}
 */
export function listen(on = {}) {
  const R = maker();
  let ended = false;
  let timer = 0;
  /** @type {any} */
  let rec = null;
  const finish = () => { if (ended) return; ended = true; clearTimeout(timer); on.end?.(); };
  if (!R) { on.error?.('no-api'); finish(); return { stop() {} }; }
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
    rec.onend = finish;
    rec.start();
    // 終わりの知らせが来ない端末の手当て（上限で止める）
    timer = Number(setTimeout(() => { try { rec.stop(); } catch { /* もう止まっている */ } setTimeout(finish, 1500); }, on.limitMs || 15000));
  } catch (e) {
    on.error?.(String(/** @type {any} */ (e)?.name || 'fail'));
    finish();
  }
  return {
    stop() { try { rec?.stop(); } catch { /* もう止まっている */ } },
  };
}
