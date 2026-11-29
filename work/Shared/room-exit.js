'use strict';
/* 나의 방 안에서 열린 작품에만 「나가기」 단추를 붙인다. 혼자 열렸을 때는 아무것도 하지 않는다.
   누르면 방(부모 창)에 알려 작품 정보로 돌아간다. 쓰는 법: <script src="../Shared/room-exit.js" data-mount=".버튼을 둘 곳" data-class="버튼 클래스"></script> */
(() => {
  if (window.parent === window) return;
  const me = document.currentScript;
  const mount = document.querySelector(me?.dataset.mount || 'body');
  if (!mount || document.getElementById('room-exit')) return;
  const button = document.createElement('button');
  button.type = 'button'; button.id = 'room-exit'; button.textContent = '나가기';
  if (me?.dataset.class) button.className = me.dataset.class;
  else button.style.cssText = 'position:fixed;top:10px;right:10px;z-index:99;min-height:40px;padding:6px 16px;background:#33aaff;color:#0b1a4d;border:2px solid #fff;border-radius:12px;font:800 15px system-ui,sans-serif;cursor:pointer';
  button.addEventListener('click', () => {
    try { window.parent.postMessage({type: 'room:return-detail'}, location.protocol === 'file:' ? '*' : location.origin); } catch (_) {}
  });
  mount.append(button);
})();
