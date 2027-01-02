// @ts-check
// 始める前の猶予（2026-12-22 本人「開始する前に、プリペアって入れて、英語でね、5秒間猶予時間が欲しいかな、全部のスタートの部分にね。」）
// 全部の流れの最初に1行だけ足す。ルーティンのデータには書かない。記録（item_start・item_end）に残さない＝集計・最速の計算に入らない。

export const PREP_SEC = 5;
export const PREP_NAME = 'Prepare';
/** 読み上げの文（日本語の声が英語の綴りを読めないので片仮名で読ませる・音声は make_voice.py の FIXED） */
export const PREP_SAY = 'プリペア';

/** @param {any} first 最初の行（色を合わせる） @param {number} sec */
export function prepStep(first, sec = PREP_SEC) {
  return { addr: '_prep', id: '', routine: '', name: PREP_NAME, say: PREP_SAY, sec, planSec: sec, color: (first && first.color) || 'c1', prep: true };
}
