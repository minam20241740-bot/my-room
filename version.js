'use strict';
// 표지·작품 목록·준희 안내가 같은 버전 표기를 쓰도록 한 곳에 둔다. 버전을 올릴 때는 이 파일만 고친다.
window.RoomVersion = Object.freeze({
  now: 'Ver 1.19',
  nextLine: '다음 업데이트 Ver 2.0 · 낮과 밤, 엔딩',
});
for (const node of document.querySelectorAll('[data-ver="now"]')) node.textContent = window.RoomVersion.now;
for (const node of document.querySelectorAll('[data-ver="next"]')) node.textContent = window.RoomVersion.nextLine;
