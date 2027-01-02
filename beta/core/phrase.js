// @ts-check
// 吹き出しの言葉を文節に分ける（2027-01-01）。言葉は変えない。DOM は使わない。
// iPhone の Safari には文節で折る指定（word-break: auto-phrase）が無いので、字の種類の変わり目で分ける。つなぎ目でだけ折るのは soft()（screens/ryuz/perch.js）と css の keep-all。

/** 文節の頭になりやすい字：漢字・カタカナ・数字 */
const HEAD = /[\p{Script=Han}\p{Script=Katakana}\d０-９A-Za-z]/u;
const KANA = /[\p{Script=Hiragana}ー]/u;
/** 前の字につく（行の頭に来ない）字 */
const TAIL = /[。、！？!?…」』）ーっゃゅょぁぃぅぇぉ\s]/u;
/** ひらがなで始まる文節（前がひらがなでも、ここで折れる） */
const KANA_HEAD = /^(いっしょ|となり|いい|ふかふか|ふわふわ|ぴかぴか|つるつる|ばっちり|ちょうど|ちょっと|ついで|ここ|この|その|どこ|どう|もう|やら|やる|やっ|よく|きれい|まん中|むずかし|しめて|うれしい|できた|できる|ばんざい|くっつい|さかさま|かっこいい|みがく|みがけ|みがい|いれて|つけて|ゆっくり|はかど)/u;
/** ひらがなと漢字が混じっていても、1つの言葉（中で折らない） */
const JOIN = /^(お茶|ひと休み|組み上が|受け止め|足の裏|枕もと|見つけちゃ|自信作|まん中|いい所|落ち着|間に合|振り子|かっこいい|すみっこ)/u;

/** @param {string} text @returns {string[]} 文節の並び（つなぐと元の言葉） */
export function phrases(text) {
  const out = [];
  let cur = '';
  let hold = 0; // この字までは折らない
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const p = text[i - 1] || '';
    const rest = text.slice(i);
    const open = /(^|\s)…+$/u.test(cur); // 「……ふふ。」の頭の点は、後ろの言葉と離さない
    const mark = /[。、！？!?…」』]/u.test(p) && !open && (!TAIL.test(c) || (c === '…' && /[。！？]/u.test(p)));
    const word = !TAIL.test(c) && KANA.test(p) && (HEAD.test(c) || (cur.length > 1 && KANA_HEAD.test(rest))) && !/^[おご]$/u.test(cur);
    const cut = cur && i >= hold && (mark || word);
    if (cut) { out.push(cur); cur = ''; }
    const j = i >= hold ? rest.match(JOIN) : null;
    if (j) hold = i + j[0].length;
    cur += c;
  }
  if (cur) out.push(cur);
  return out;
}
