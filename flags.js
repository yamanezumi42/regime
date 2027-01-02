// @ts-check
// スイッチ（2026-12-17 本人「スタートを押すだけ。編集などは画面から無くす。直すのは Claude」）。
// edit: false ＝本人の画面から直す入口を隠す（ホームの「…」・#/edit・#/history・集計の記録の直し/削除・予定表の印/外す/移す/Google へ足す・結果の計測の確定）。
// 戻す時は true にして配信するだけ（消した物は無い）。隠す見た目は screens/tabs.css の #app[data-edit="0"]。
// ryuz: false ＝リュズ（実行中に一緒に作業する絵）の大元を切る。本人の入/切は設定の「リュズ」（settings.ryuz・初めは入）。
// one: false ＝ホームの一番上の「1つだけやる」（次の1つの行とリュズ）を切る。切れば前のホームに完全に戻る（2027-01-01）。
// rest: false ＝25分くらいの切れ目の休憩の大元を切る。本人の入/切は設定の「休憩」（settings.rest・初めは入）。
// live: false ＝速足し（実行中に、チャットで言われた行を置き場から読んで入れる・tools/live.py）の大元を切る（2027-01-01）。
// plan・stats: false ＝下のタブから予定表・集計を隠す（2026-12-17 本人「予定表と集計はいらない。そこにタスク」）。画面とデータは残す（true で戻る）。
// tasks: false ＝下のタブからタスクを隠す（本人「このタスクっていうのは別にいらないかな」）。画面・データ・tools/task.py は残す（true で戻る）。
// room: false ＝素材と家具・リュズの部屋（実行の画面の素材の1列・終わりの素材・下のタブの部屋）の大元を切る。持ち物は消えない（2027-01-01）。
// osewa: false ＝デイリークエスト・仲間フミ・プレゼント・手紙・思い出の絵の大元を切る（room も true の時だけ動く。切っても持ち物は消えない。つなぎ方＝お世話_つなぎ.md・2027-01-01）。
// openData: false ＝本人の流れ・予定・声を公開の data/ から読まない（非公開と端末の控えだけ・段2）。ship.py もこの印を見て、公開へ写さない（2027-01-02）。
export const FLAGS = { openData: false, edit: false, plan: false, stats: false, tasks: false, ryuz: true, one: true, rest: true, live: true, room: true, osewa: true };
