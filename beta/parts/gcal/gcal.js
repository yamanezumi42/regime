// @ts-check
// 部品：Google カレンダーへ書く（SPEC §3-16・§6-11 乙・§10-11 が決まるまで初めは切）。
// 入にすると予定表の日の中に、「リジーム」カレンダーへ予定を足す欄と消すボタンが出る（画面は screens/plan/plan_day.js）。
// 書く先は非公開の置き場 calendar/events.json（ports/gcal.js）。Google への反映は regime-records の Actions が30分おき。
// 読む（予定表に Google の予定を出す）のはこの部品が切でも行う。
export default {
  id: 'gcal',
  mount() {},
};
