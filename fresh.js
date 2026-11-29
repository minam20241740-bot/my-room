'use strict';
/* 설정의 「새로고침하면 처음부터」가 켜져 있고 이번 열기가 새로고침(F5)이면, 방을 열기 전에 진행도를 비우고 UID를 새로 받게 한다.
   방명록·이름·설정과 작품 안 게임의 저장은 그대로 둔다. 링크로 처음 들어오거나 뒤로 가기로 돌아온 경우에는 아무것도 하지 않는다. */
(() => {
  try {
    const options = JSON.parse(localStorage.getItem('MyRoom.Options.1')) || {};
    const nav = performance.getEntriesByType('navigation')[0];
    if (options.freshOnReload !== true || !nav || nav.type !== 'reload') return;
    localStorage.removeItem('MyRoom.FirstSort.1');
    localStorage.removeItem('MyRoom.DaySeen.1');
    const profile = JSON.parse(localStorage.getItem('MyRoom.Profile.1'));
    if (profile && typeof profile === 'object') {
      profile.uid = '';   // 비워 두면 profile.js가 새 번호를 받는다
      profile.srv = false;
      profile.prompted = false;
      profile.resets = (profile.resets || 0) + 1;
      localStorage.setItem('MyRoom.Profile.1', JSON.stringify(profile));
    }
  } catch { /* 저장 칸을 쓸 수 없으면 그대로 연다 */ }
})();
