// @ts-check
// 起きた事 → 鳴らす物の一覧（§3-4・§6-5）。音そのものは鳴らさない（鳴らすのは ports/audio.js だけ）。
// 遅れて知った事（裏に回っていた間に起きた事）は鳴らし直さない。

export const LIVE_MS = 1500;
export const NEXT_WORD = '次は';
/** 日ごとに変わる文（Google の予定の名前など）の頭。音声ファイルを作らず、端末の読み上げ（audio.js）で読む */
export const TTS = 'tts:';

/**
 * @param {any[]} signals runner が返した一覧
 * @param {number} now
 * @param {{ sfx?: boolean, voice?: boolean }} [opt]
 * @returns {{ names: string[], drop: boolean }[]} names は 'sfx:pi' / 'sfx:pon' / 'say:<文>'
 */
export function soundsFor(signals, now, opt = {}) {
  const sfx = opt.sfx !== false;
  const voice = opt.voice !== false;
  const out = [];
  const live = signals.filter((s) => now - s.t < LIVE_MS);
  // 同じ時刻に終わりと始まりが来る：ポーンは1回だけ
  let ponAt = -1;
  for (const s of live) {
    if (s.k === 'cue' && s.c === 'beep') {
      if (sfx) out.push({ names: ['sfx:pi'], drop: false });
    } else if (s.k === 'cue' && s.c === 'next') {
      // 終わり6秒前の「次は〇〇」は鳴らさない（2026-12-22 本人「次を読むはいらないかな。うるさい」）
    } else if (s.k === 'cue' && s.c === 'name') {
      if (voice && s.say) out.push({ names: sayNames(s), drop: true });
    } else if (s.k === 'live' && !s.miss && s.by !== 'hand') { // 速足しで行が入った
      if (sfx) out.push({ names: ['sfx:pi', 'sfx:pi'], drop: false });
    } else if (s.k === 'item_start' || s.k === 'run_end') {
      if (sfx && ponAt !== s.t) { out.push({ names: ['sfx:pon'], drop: false }); ponAt = s.t; }
    }
  }
  return out;
}

/** 読み上げの音の名前。決まった文を続けて鳴らす時は parts（例：明日は木曜＋筋トレあり） */
function sayNames(s) {
  return (Array.isArray(s.parts) && s.parts.length ? s.parts : [s.say]).map((x) => `say:${x}`);
}

/**
 * 順番待ちの列。前の音の終わりの後に予約する。同時に2つ鳴らさない。
 * 詰まった時は捨ててよい物（読み上げ）だけ捨てる。切り替わりの音は捨てない。
 * @param {{ maxLag?: number, gap?: number }} [opt] 秒
 */
export function makeSoundQ(opt = {}) {
  const maxLag = opt.maxLag ?? 1.2;
  const gap = opt.gap ?? 0.03;
  let end = 0;
  return {
    /**
     * @param {{ names: string[], drop: boolean }[]} reqs
     * @param {number} nowSec 音の時計（AudioContext.currentTime）
     * @param {(name: string) => number | null} durOf 長さ（秒）。無い音は null
     * @returns {{ name: string, when: number }[]}
     */
    schedule(reqs, nowSec, durOf) {
      const plan = [];
      for (const r of reqs) {
        // 1つでも音が無ければ、その組は鳴らさない（「次は」だけ鳴るのを防ぐ）
        if (!r.names.length || r.names.some((n) => durOf(n) == null)) continue;
        const names = r.names;
        let when = Math.max(nowSec + 0.02, end + gap);
        if (r.drop && when - nowSec > maxLag) continue;
        for (const n of names) {
          plan.push({ name: n, when });
          when += /** @type {number} */ (durOf(n)) + gap;
        }
        end = when - gap;
      }
      return plan;
    },
    reset() { end = 0; },
  };
}
