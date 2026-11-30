'use strict';
/* 엔딩 「주마등」: 모든 작품을 정리한 뒤 볼 수 있는 이어 보기.
   2D 준희 → 3D 준희 → 지나온 작품들이 빠르게 스쳐 감 → 각 작품의 인물 인사 → 처음으로 돌아가 반복한다.
   닫기·Esc로 언제든 나갈 수 있고, 내 기록에서 다시 볼 수 있다. 실사 준희 그림이 생기면 SLIDES의 'live' 자리에 넣는다. */
(() => {
  const FACES = [
    ['assets/Junhee_face_guide.jpg', '안내하는 준희'],
    ['assets/Junhee_face_sort.jpg', '정리하는 준희'],
    ['assets/Junhee_face_wake.jpg', '깨어나는 준희'],
  ];
  const GREET = [
    ['assets/char/aqua_p01.jpg', '안녕하세요. 아쿠아예요.'],
    ['assets/char/bubblin_p01.jpg', '안녕하세요. 버블린이에요.'],
    ['assets/char/judy_p01.jpg', '안녕하세요. 주디예요.'],
    ['assets/char/kitty_p01.jpg', '안녕하세요. 헬로키티예요.'],
    ['assets/char/momoel_p01.jpg', '안녕하세요. 모모엘이에요.'],
  ];
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const reduced = () => { try { const o = JSON.parse(localStorage.getItem('MyRoom.Options.1')) || {}; return o.motion === 'reduce' || matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
  const css = el('style'); css.textContent = [
    '#ending{border:0;padding:0;margin:0;width:100vw;height:100vh;max-width:none;max-height:none;background:#050813;color:#fff;overflow:hidden}',
    '#ending::backdrop{background:#050813}',
    '#ending .en-stage{position:absolute;inset:0;display:grid;place-items:center}',
    '#ending .en-img{position:absolute;left:50%;top:12vh;transform:translateX(-50%);max-width:90vw;max-height:64vh;object-fit:contain;opacity:0;transition:opacity .7s linear;border:4px solid #fff}',
    '#ending .en-img.face{height:64vh;width:auto}',
    '#ending .en-img.on{opacity:1}',
    '#ending .en-flash{position:absolute;left:50%;top:12vh;transform:translateX(-50%);max-width:86vw;max-height:64vh;object-fit:contain;opacity:0;border:4px solid #33aaff}',
    '#ending .en-flash.on{opacity:1}',
    '#ending canvas{position:absolute;left:50%;top:10vh;transform:translateX(-50%);width:min(90vw,60vh);height:70vh;opacity:0;transition:opacity .7s linear}',
    '#ending canvas.on{opacity:1}',
    '#ending .en-cap{position:absolute;left:0;right:0;bottom:0;min-height:15vh;display:flex;align-items:center;justify-content:center;text-align:center;background:#050813;font:700 clamp(24px,4.4vw,40px)/1.4 Pretendard,system-ui,sans-serif;padding:1vh 5vw}',
    '#ending .en-tag{position:absolute;left:4vw;top:4vh;font:700 24px/1.2 Pretendard,system-ui,sans-serif;background:#33aaff;color:#050813;padding:8px 16px}',
    '#ending .en-close{position:absolute;right:4vw;top:4vh;font:700 24px/1.2 Pretendard,system-ui,sans-serif;background:#050813;color:#fff;border:3px solid #fff;padding:8px 18px;cursor:pointer;min-height:48px}',
    '#ending .en-close:focus-visible{outline:4px solid #ffd92e;outline-offset:3px}',
  ].join('');
  document.head.appendChild(css);

  let dlg, imgA, imgB, flash, canvas, cap, tag, timer = 0, token = 0, three = null, opener = null;
  function build() {
    dlg = el('dialog'); dlg.id = 'ending'; dlg.setAttribute('aria-label', '엔딩');
    const stage = el('div', 'en-stage');
    imgA = el('img', 'en-img'); imgB = el('img', 'en-img'); flash = el('img', 'en-flash'); canvas = el('canvas');
    imgA.alt = imgB.alt = flash.alt = ''; canvas.setAttribute('aria-hidden', 'true');
    stage.append(imgA, imgB, flash, canvas);
    cap = el('p', 'en-cap'); cap.setAttribute('aria-live', 'polite'); tag = el('p', 'en-tag');
    const close = el('button', 'en-close', '닫기'); close.type = 'button'; close.addEventListener('click', stop);
    dlg.append(stage, tag, cap, close);
    dlg.addEventListener('close', () => { token++; clearTimeout(timer); if (three) three.pause(); opener?.focus?.({preventScroll: true}); opener = null; });
    dlg.addEventListener('click', (e) => { if (e.target === dlg) stop(); });
    document.body.appendChild(dlg);
  }
  let showing = null;
  function show(src, caption, label) {   // 두 장을 번갈아 겹쳐 서서히 바꾼다
    const next = showing === imgA ? imgB : imgA;
    next.classList.toggle('face', /Junhee_face/.test(src)); next.src = src; void next.offsetWidth; next.classList.add('on'); if (showing) showing.classList.remove('on'); showing = next;
    canvas.classList.remove('on'); flash.classList.remove('on');
    cap.textContent = caption || ''; tag.textContent = label || '';
  }
  const wait = (ms, my) => new Promise((res) => { timer = setTimeout(() => res(my === token), ms); });

  async function load3d() {   // 3D 준희: 가볍게 돌려 보여 준다
    if (three) return three;
    const T = window.THREE; if (!T) return null;
    try {
      const loader = new (T.GLTFLoader || window.GLTFLoader)();
      const gltf = await new Promise((ok, no) => loader.load('assets/Junhee.glb', ok, undefined, no));
      const renderer = new T.WebGLRenderer({canvas, antialias: true, alpha: true}); renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
      const scene = new T.Scene(), camera = new T.PerspectiveCamera(30, 1, .1, 100);
      scene.add(new T.HemisphereLight('#ffffff', '#8890aa', 1.6)); const key = new T.DirectionalLight('#fff4e0', 2.2); key.position.set(2, 3, 4); scene.add(key);
      const model = gltf.scene; scene.add(model);
      // 이 모델의 동작은 방에서 깨어나 첫 정리를 하는 연기라서, 끝 장면(서서 팔을 내린 자세)에 멈춰 세운다. 앞모습은 -z 쪽이다.
      let mixer = null; if (gltf.animations && gltf.animations.length) { mixer = new T.AnimationMixer(model); const act = mixer.clipAction(gltf.animations[0]); act.play(); act.time = gltf.animations[0].duration - .01; act.paused = true; mixer.update(0); }
      model.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(model, true), size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3());
      model.position.sub(mid); const dist = Math.max(size.y, size.x * 1.1) / 2 / Math.tan(15 * Math.PI / 180) * 1.2;
      camera.position.set(0, 0, -dist); camera.lookAt(0, 0, 0);
      let raf = 0, last = 0, spin = 0, paused = true;
      const resize = () => { const w = canvas.clientWidth || 600, h = canvas.clientHeight || 600; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
      const loop = (now) => { if (paused) return; const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; spin += dt * (reduced() ? 0 : .6); model.rotation.y = Math.sin(spin) * .5; resize(); renderer.render(scene, camera); raf = requestAnimationFrame(loop); };
      three = {play() { if (!paused) return; paused = false; last = performance.now(); raf = requestAnimationFrame(loop); }, pause() { paused = true; cancelAnimationFrame(raf); }};
      return three;
    } catch { return null; }
  }

  async function run(my) {
    const faces = FACES, short = reduced() ? 1800 : 1500;
    const thumbs = (() => { try { return (window.RoomPortfolioData || []).map((w) => w.image).filter(Boolean); } catch { return []; } })();
    while (my === token) {
      for (const [src, text] of faces) { show(src, text, '2D'); if (!await wait(2600, my)) return; }
      const t3 = await load3d();
      if (t3) { showing?.classList.remove('on'); showing = null; canvas.classList.add('on'); cap.textContent = '3D로 만나요'; tag.textContent = '3D'; t3.play(); if (!await wait(4200, my)) return; t3.pause(); }
      // 실사 준희: 그림이 아직 없어 이 자리는 비워 둔다
      if (thumbs.length) {   // 주마등: 지나온 작품들이 빠르게 스쳐 간다
        showing?.classList.remove('on'); showing = null; canvas.classList.remove('on'); tag.textContent = '지나온 자리'; cap.textContent = '';
        const step = reduced() ? 900 : 180;
        for (const src of thumbs) { flash.src = src; flash.classList.add('on'); if (!await wait(step, my)) return; }
        flash.classList.remove('on');
      }
      for (const [src, text] of GREET) { show(src, text, '인사'); if (!await wait(short + 1200, my)) return; }
      show(FACES[2][0], '다녀가 줘서 고마워요.', '준희'); if (!await wait(3200, my)) return;
    }
  }
  function open(from) {
    if (!dlg) build();
    if (dlg.open) return;
    opener = from || document.activeElement; token++; showing = null; imgA.classList.remove('on'); imgB.classList.remove('on');
    dlg.showModal(); dlg.querySelector('.en-close').focus({preventScroll: true});
    run(token);
  }
  function stop() { if (dlg?.open) dlg.close(); }
  window.RoomEnding = {open, close: stop, isOpen: () => !!dlg?.open};
})();
