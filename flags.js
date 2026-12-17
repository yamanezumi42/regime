// @ts-check
// スイッチ（2026-12-17 本人「スタートを押すだけ。編集などは画面から無くす。直すのは Claude」）。
// edit: false ＝本人の画面から直す入口を隠す（ホームの「…」・#/edit・#/history・集計の記録の直し/削除・予定表の印/外す/移す/Google へ足す・結果の計測の確定）。
// 戻す時は true にして配信するだけ（消した物は無い）。隠す見た目は screens/tabs.css の #app[data-edit="0"]。
// plan・stats: false ＝下のタブから予定表・集計を隠す（2026-12-17 本人「予定表と集計はいらない。そこにタスク」）。画面とデータは残す（true で戻る）。
export const FLAGS = { edit: false, plan: false, stats: false };
