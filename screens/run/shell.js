// @ts-check
// 実行の画面の形（2027-01-01）：上の行（全体の残り・袋・＋）、数字と名前、下の板（flow_bar.js）、止めた時に下から出る板（.run-stop）。
import { mb, mark, btn, sew, dots } from '../../ui/kit.js';
import { dropHtml } from './drop_btn.js';

/** @param {boolean} solo 終わった後の休憩だけの回 */
export const runHtml = (solo) => `
  <div class="run">
    <div class="run-top">
      <span class="run-all">${mark('tokei')}<b data-v="all"></b></span>
      <span class="run-gap"></span>
      ${mb('tuki', 'data-a="short" aria-label="短い版" hidden', 'run-short')}
      ${mb('tome', 'data-a="menu" aria-label="メニュー" hidden', 'run-menu')}
      <button class="run-mats k-push" aria-label="素材" hidden></button>
      ${mb('tasu', `data-a="want" aria-label="追加" ${solo ? 'hidden' : ''}`, 'run-want')}
    </div>
    <div class="run-live" aria-live="polite"><i></i><span></span></div>
    <i class="run-pad"></i>
    <div class="run-main">
      <img class="run-media" alt="" hidden>
      <div class="run-num">
        <button class="run-step is-prev" data-a="prev" data-gesture="1" aria-label="前へ" hidden>${mark('mae')}</button>
        <div class="run-left" data-v="left"></div>
        <button class="run-step is-next" data-a="next" data-gesture="1" aria-label="次へ">${mark('mae')}</button>
      </div>
      <div class="run-name" data-v="name"></div>
      <a class="run-link" rel="noopener noreferrer" aria-label="開く" data-gesture="1" hidden>${mark('play')}</a>
      <div class="run-part"></div>
      <div class="run-choice" hidden></div>
      <div class="run-paused">${mark('tome')}</div>
      ${btn('ok', '完了', 'data-a="done" data-gesture="1" hidden', 'big wide run-done')}
    </div>
    <button class="run-tugi" data-a="next" data-gesture="1" aria-label="次へ">${mark('mae')}</button>
    <div class="run-tome" role="button" aria-label="一時停止">${mark('tome')}</div>
    ${dropHtml}
    ${mb('isu', 'data-a="room" data-gesture="1" aria-label="部屋" hidden', 'run-room')}
    <div class="run-next"></div>
    <div class="run-stop" data-nogesture hidden>${sew}
      <div class="run-info">
        <span class="run-end">${mark('hata')}<b data-v="end"></b></span>
        <span class="run-delay">${mark('tokei')}<b data-v="delay"></b></span>
        <span class="run-count">${mark('masu')}<b data-v="count"></b></span>
      </div>
      <div class="run-grp"><span data-v="grp"></span><b data-v="gleft"></b></div>
      ${dots}
      <div class="run-ctl">
        ${mb('oto', 'data-a="sound" aria-label="音"', 'run-sound')}
        ${btn('play', '再開', 'data-a="resume"', 'run-go')}
        <button data-a="quit" class="k-mb k-push run-quit" data-hold="1" aria-label="終了（長押し）"><svg class="run-hold" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="35" pathLength="1"/></svg>${mark('owari')}</button>
      </div>
      <div class="run-ask">${btn('play', '続ける', 'data-a="more"', 'big wide run-more')}${btn('owari', '終了', 'data-a="enough"', 'wide cr run-enough')}</div>
    </div>
  </div>`;
