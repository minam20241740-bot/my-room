'use strict';
// 표지·패치 노트·설정이 같은 버전 표기를 쓰도록 한 곳에 둔다. 버전을 올릴 때는 이 파일만 고친다.
window.RoomVersion = Object.freeze({
  number: '1.0',
  stage: 'Prototype',
  full: 'Ver 1.0 Prototype',
  note: '프로토타입입니다. 앞으로도 계속 업데이트됩니다.',
});
for (const node of document.querySelectorAll('[data-ver]')) node.textContent = window.RoomVersion.full;
