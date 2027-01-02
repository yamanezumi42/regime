// @ts-check
/** 見た目の設定（§4-2・§5-5）：大きさだけ（2027-01-01〜）。前の版で選んだ字・色・背景は端末に残るが、新しい色を壊すので使わない */
export function applyLook(conf) {
  const r = document.documentElement.style;
  if (conf.size) r.setProperty('--ui-zoom', String(conf.size)); else r.removeProperty('--ui-zoom');
}
