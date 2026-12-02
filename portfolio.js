'use strict';

(() => {
  const works = window.RoomPortfolioData;
  const gallery = window.RoomGallery;
  const titleForStation = id => id === 'Start' ? '준희의 책상' : gallery.objects[id].zone;
  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  };
  const index = make('dialog', 'portfolio-index');
  index.id = 'portfolio-index';
  const detail = make('dialog', 'portfolio-detail');
  detail.id = 'portfolio-detail';
  const notes = make('dialog', 'portfolio-index portfolio-notes-window');   // 패치 노트: 표지의 버전 글자나 설정에서 연다
  notes.id = 'portfolio-notes';
  document.body.append(index, detail, notes);
  // 휴대폰에서는 게임·체험을 작은 창이 아니라 화면 전체에 연다(위에 작품 정보·닫기가 늘 붙어 있다)
  const stage = make('dialog', 'portfolio-stage'); stage.id = 'portfolio-stage'; document.body.append(stage);
  const touchLike = () => matchMedia('(pointer:coarse)').matches || innerWidth < 760;
  function closeStage() { const f = stage.querySelector('iframe'); if (f) f.src = 'about:blank'; if (stage.open) stage.close(); stage.replaceChildren(); delete document.body.dataset.gameOpen; window.RoomRepaint?.(); }
  function openStage(work, experience) {
    const bar = make('div', 'stage-bar');
    const back = make('button', 'stage-back', '작품 정보'); back.type = 'button'; back.addEventListener('click', closeStage);
    const name = make('strong', 'stage-title', work.title);
    const quit = make('button', 'stage-close', '닫기'); quit.type = 'button'; quit.addEventListener('click', () => { closeStage(); detail.close(); document.querySelector('#work-view[open]')?.close(); });
    bar.append(back, name, quit);
    const frame = make('iframe', 'stage-frame'); frame.src = experience.url; frame.title = work.title + ' 체험'; frame.allow = 'fullscreen; autoplay';
    const loader = make('div', 'stage-loader', experience.mb >= 10 ? '불러오는 중이에요 · 처음에는 약 ' + experience.mb + 'MB를 받아 오래 걸릴 수 있어요' : '불러오는 중이에요…'); loader.setAttribute('role', 'status');
    frame.addEventListener('load', () => loader.remove()); setTimeout(() => loader.remove(), 90000);
    stage.replaceChildren(bar, frame, loader);
    if (work.orient === 'landscape' && innerHeight > innerWidth) { const hint = make('p', 'stage-hint', '휴대폰을 가로로 돌리면 더 크게 볼 수 있어요.'); stage.append(hint); setTimeout(() => hint.remove(), 7000); }
    document.body.dataset.gameOpen = '1'; stage.showModal(); pushLayer(); back.focus({preventScroll: true});
  }
  stage.addEventListener('cancel', event => { event.preventDefault(); closeStage(); });
  // 휴대폰 뒤로 가기: 목록 → 상세 → 전체 화면 순으로 쌓아 두고 뒤로 가면 맨 위 창부터 닫는다
  let pushed = 0, skipPop = 0, popping = false;
  const layers = () => [notes, stage, detail, index];
  const pushLayer = () => { try { history.pushState({roomLayer: ++pushed}, ''); } catch (e) { pushed++; } };
  const afterClose = () => { if (popping || pushed <= 0) return; pushed--; skipPop++; try { history.back(); } catch (e) { skipPop--; } };
  for (const dialog of layers()) dialog.addEventListener('close', afterClose);
  window.addEventListener('popstate', () => {
    if (skipPop > 0) { skipPop--; return; }
    const top = layers().find(dialog => dialog.open); if (!top) return;
    popping = true; pushed = Math.max(0, pushed - 1);
    if (top === stage) closeStage(); else top.close();
    setTimeout(() => { popping = false; }, 50);
  });
  window.RoomPlayView = {touchLike, open: (title, url, orient) => openStage({title, orient}, {url})};   // 방 안 진열대(gallery.js)에서도 같은 전체 화면 보기를 쓴다
  const badgeFor = work => work.status === 'wip' ? '진행 중' : work.device === 'pad' ? '휴대폰 조작 패드 지원' : work.device === 'pc' ? '컴퓨터에서 더 편해요' : '';
  const noteFor = work => [work.experience?.mb >= 10 ? '처음 열 때 약 ' + work.experience.mb + 'MB를 내려받습니다. 와이파이에서 여는 것을 권합니다.' : '',
    work.status === 'wip' ? '진행 중인 작업입니다. 전시 기간에도 계속 다듬어 이 주소에서 갱신합니다.' : '',
    work.device === 'pad' ? '휴대폰에서는 화면의 조작 패드로 움직일 수 있습니다. 컴퓨터에서는 키보드가 더 편합니다.' : work.device === 'pc' ? '컴퓨터의 키보드·마우스에 맞춘 작품입니다.' : ''].filter(Boolean);

  function releasePlayer() {
    const player = detail.querySelector('.portfolio-live');
    if (!player) return;
    if (player.tagName === 'VIDEO') {
      player.pause();
      player.removeAttribute('src');
      player.load();
    } else {
      player.src = 'about:blank';
    }
    player.remove();
  }

  function closeButton(dialog) {
    const button = make('button', 'portfolio-close', '닫기');
    button.type = 'button';
    button.addEventListener('click', () => {
      if (dialog === detail) releasePlayer();
      dialog.close();
    });
    return button;
  }

  function openWork(work, parentWork) {
    if (work.station && work.station !== 'Start') window.RoomJunhee?.go(work.station);   // 작품을 열면 준희가 그 작품의 자리 앞에 서 있다
    releasePlayer();
    detail.replaceChildren(closeButton(detail));
    detail.setAttribute('aria-labelledby', 'portfolio-work-title');
    if (parentWork) {
      const back = make('button', 'portfolio-back', parentWork.id === 'W003' ? '세 가지 플레이로 돌아가기' : '앞 화면으로 돌아가기');
      back.type = 'button';
      back.addEventListener('click', () => {
        openWork(parentWork);
        detail.querySelector('[data-work="' + work.id + '"]')?.focus();
      });
      detail.append(back);
    }
    detail.append(make('p', 'portfolio-kind', titleForStation(work.station)),
      make('h2', '', work.title), make('p', 'portfolio-description', work.description));
    detail.querySelector('h2').id = 'portfolio-work-title';
    for (const note of noteFor(work)) detail.append(make('p', 'portfolio-note', note));
    if (work.credit) detail.append(make('p', 'portfolio-kind', work.credit));
    const picture = make(work.image ? 'img' : 'div', 'portfolio-art');
    if (work.image) {
      picture.src = work.image;
      picture.alt = work.title;
    }
    detail.append(picture);
    const actions = make('div', 'portfolio-actions');
    if (work.experience) {
      const experience = work.experience;
      const button = make('button', '', experience.label);
      button.type = 'button';
      button.addEventListener('click', () => {
        if (experience.type === 'page') {
          detail.close(); index.close();
          if (document.body.dataset.phase === 'cover') document.querySelector('#wake').click();
          return;
        }
        if (experience.type === 'game' && touchLike()) { openStage(work, experience); return; }
        const previous = detail.querySelector('.portfolio-live');
        if (previous) {
          previous.focus();
          return;
        }
        const player = make(experience.type === 'video' ? 'video' : 'iframe', 'portfolio-live');
        player.src = experience.url;
        if (experience.type === 'video') {
          player.controls = true; player.playsInline = true;
          if (work.id === 'W002') player.style.aspectRatio='12 / 7';
        } else {
          player.title = work.title + ' 체험';
          player.allow = 'fullscreen';
        }
        player.tabIndex = 0;
        const waiting = make('p', 'portfolio-loading', experience.mb >= 10 ? '불러오는 중이에요 · 처음에는 약 ' + experience.mb + 'MB를 받아 오래 걸릴 수 있어요' : '불러오는 중이에요…'); waiting.setAttribute('role', 'status');
        const done = () => waiting.remove(); player.addEventListener(experience.type === 'video' ? 'loadeddata' : 'load', done); player.addEventListener('error', done); setTimeout(done, 90000);
        if (experience.type === 'video' && work.image) player.poster = work.image;   // 재생 전 검은 상자 대신 작품 그림
        detail.insertBefore(player, picture); player.before(waiting);
        if (experience.type === 'video') { if (experience.loop) player.loop = true; const started = player.play?.(); if (started) started.catch(() => {}); }   // 누르면 바로 재생, 짧은 클립은 반복
        button.setAttribute('aria-expanded','true');
        player.focus({preventScroll:true});
        // 위에 붙어 있는 닫기 단추 바로 아래에 체험 화면이 오게 창을 내린다(닫기가 화면 밖으로 밀려나지 않게)
        const top = player.getBoundingClientRect().top - detail.getBoundingClientRect().top + detail.scrollTop;
        detail.scrollTo({top: Math.max(0, top - 64)});
      });
      if (experience.type !== 'page') button.setAttribute('aria-expanded', 'false');
      actions.append(button);
      if (experience.type === 'game') {
        const expand = make('a', '', '새 창에서 열기');
        expand.href = experience.url;
        expand.target = '_blank';
        expand.rel = 'noopener';
        actions.append(expand);
      }
    }
    if (work.plan) {
      const plan = make('a', '', work.id === 'W001' ? '30쪽 기획서 부록' : '기획서 PDF');
      plan.href = work.plan; plan.target = '_blank'; plan.rel = 'noopener';
      actions.append(plan);
    }
    detail.insertBefore(actions, picture);
    if (work.howto) { const how = make('p', 'portfolio-howto'); how.append(make('strong', '', '하는 법 '), document.createTextNode(work.howto)); detail.insertBefore(how, actions); }   // 뭘 하는 작품인지 바로 알 수 있게
    if (work.related?.length) {
      const related = make('section', 'portfolio-station');
      related.append(make('h3', '', work.id === 'W003' ? '세 가지 플레이' : work.id === 'W021' ? '새로 디자인한 포스터' : '함께 보는 작업'));
      const list = make('div', 'portfolio-grid');
      list.append(...work.related.map(child => card(child, work)));
      related.append(list); detail.append(related);
    }
    if (!detail.open) { detail.showModal(); pushLayer(); }
    else detail.querySelector('.portfolio-back, .portfolio-close').focus();
    detail.scrollTop = 0;
  }
  detail.addEventListener('cancel', releasePlayer);
  detail.addEventListener('close', () => {
    if (!detail.open) releasePlayer();
  });
  window.addEventListener('message', event => {
    const sameOrigin = event.origin === location.origin || (location.protocol === 'file:' && event.origin === 'null');
    const sframe = stage.querySelector('iframe');
    if (sframe && sameOrigin && event.source === sframe.contentWindow) {
      if (event.data?.type === 'room:close-work') { closeStage(); detail.close(); }
      if (event.data?.type === 'room:return-detail') closeStage();
      return;
    }
    const frame = detail.querySelector('iframe.portfolio-live');
    if (!frame || !sameOrigin || event.source !== frame.contentWindow) return;
    if (event.data?.type === 'room:close-work') detail.close();
    if (event.data?.type === 'room:return-detail') {
      releasePlayer();
      const play = detail.querySelector('.portfolio-actions button');
      play?.setAttribute('aria-expanded','false');
      play?.focus();
    }
  });


  function card(work, parentWork) {
    const button = make('button', 'portfolio-card');
    button.type = 'button'; button.dataset.work = work.id;
    if (work.image) {
      const image = make('img'); image.src = work.image; image.alt = ''; image.loading = 'lazy';
      button.append(image);
    }
    button.append(make('span', 'portfolio-kind', work.kind), make('strong', '', work.title));
    const badge = badgeFor(work); if (badge) button.append(make('span', 'portfolio-badge', badge));
    button.addEventListener('click', () => openWork(work, parentWork));
    return button;
  }

  // 전시가 시작된 뒤의 수정 기록(QR과 주소는 그대로 두고 이 목록만 늘어난다)
  const PATCHES = [
    ['11.26', '휴대폰에서 게임·체험을 화면 전체로 열고, 위에 작품 정보·닫기를 늘 붙였습니다.'],
    ['11.26', '우회선·멜루·탐정 사무소 A·C안에 휴대폰용 조작 패드를 달았습니다.'],
    ['11.26', '작품 카드에 기기 안내와 진행 중 표시를 넣고, 종류로 보기를 더했습니다.'],
    ['11.26', '새 작품 「전하지 못한 말」(실사 뮤직비디오, 가편집)을 넣었습니다. 영상은 누르면 바로 재생되고 짧은 클립은 반복됩니다.'],
    ['11.26', '나의 그림자 영상을 새 버전(손이 튀어나와 바닥을 내려치며 전시실이 무너지는 마무리)으로 바꿨습니다.'],
    ['11.26', '탐정 사무소 A·B·C와 우회선: 휴대폰 가로 화면에서 작았던 단추를 손가락 크기로 키우고, 우회선 글자를 읽을 수 있게 했습니다.'],
    ['11.26', '방 안 탐정 책상에서 고른 게임도 휴대폰에서는 화면 전체로 열립니다.'],
    ['11.26', '휴대폰 뒤로 가기 단추가 사이트를 나가지 않고 열린 창을 하나씩 닫습니다.'],
    ['11.26', '용량이 큰 게임은 열기 전에 크기를 알리고 불러오는 동안 안내를 띄웁니다. 영상은 재생 전에 작품 그림이 보입니다.'],
    ['11.26', '링크를 공유하면 제목과 표지 그림이 미리보기로 보입니다.'],
    ['11.26', '준희가 걷는 동작 없이, 방의 자리 메뉴와 작품 목록에서 고른 자리 앞으로 바로 옮겨 섭니다. 준희는 지금 어느 자리에서 작품을 보는지 알려 주는 말입니다.'],
    ['11.26', '3D 방이 정지 그림으로 바뀌던 문제를 고쳤습니다.'],
    ['11.26', '표지를 화면에 꽉 차게 키우고 아래 단추 줄을 없앴습니다. 작품의 세계와 기획 의도는 방 안쪽 위 단추에서 언제든 열립니다.'],
    ['11.26', '단추·안내창·작품 자리 판을 번지는 색 없이 단색의 각진 모양으로 바꾸고, 탐정 사무소 A·B·C의 단추·카드·막대도 단색으로 맞췄습니다.'],
    ['11.26', '휴대폰을 가로로 눕히면 표지가 화면 높이에 맞게 커지고, 작품 자리 판이 대화창에 가려지지 않습니다.'],
    ['11.26', '표지는 그림 어디를 눌러도 시작됩니다. 단추 글자를 굵게, 작품 자리 판의 작은 글자를 키웠습니다.'],
    ['11.26', '준희가 깨어나는 장면에 비스듬한 색 판이 걷히는 전환, 놀람 표시 「앗!」, 표지와 같은 제목 글자 판을 더했습니다. 준희와 3D 장면은 그대로입니다.'],
    ['11.26', '탐정 사무소 A안의 화면 단추·창(지도·임무·메뉴 등)을 반투명·둥근 모서리·번지는 그림자 없이 단색의 각진 모양으로 정리했습니다.'],
    ['11.27', '「작품의 세계」를 「작품 목록」으로 바꾸고, 작품 수 표시와 어지럽던 분류를 줄였습니다.'],
    ['11.27', '준희가 말할 때 얼굴이 보이도록 대화창에 2D 준희 그림을 넣었습니다.'],
    ['11.27', '기획 의도를 짧고 쉬운 말로 다시 썼습니다. 작품마다 하는 법과 불러오는 중 표시를 넣고, 포스터 찾기는 한 곳으로 합쳤습니다.'],
    ['11.27', '포스터 찾기에서 BLUKY가 눌리지 않던 문제와 준희 말풍선이 화면을 가리던 문제를 고쳤습니다. 캠퍼스 마켓은 이름 바꾸기와 「구합니다」 글쓰기를 더했습니다.'],
    ['11.27', '드림랜드에 불러오기 표시와 문 열고 닫기를, 아쿠아에 왼쪽·오른쪽 옆모습 보기를 더했습니다.'],
    ['11.27', '탐정 사무소 A·B·C: 컴퓨터와 폰 안내를 나누고, 전투 기다림을 줄이고, 화면이 멈추면 이어서 할 수 있게 했습니다. 폰 부담을 줄이려고 게임을 여는 동안 뒤의 방 그림은 쉬게 했습니다.'],
    ['11.27', '나의 그림자 영상을 다시 고쳤습니다. 도둑이 밧줄을 빠르게 내려오고, 보석만 붉게 빛나며, 그림자가 작게 나와 도둑을 붙잡을 때마다 커집니다. 기획 의도 글도 짧게 다시 썼습니다.'],
    ['11.27', '방 화면에 조작 안내를 더했습니다. 마우스로 누르는 방이라는 말(휴대폰은 손가락)과 단계마다 눌러야 할 곳을 대화창에 적고, 위쪽에 「조작법」 창을 만들었습니다. 마우스를 올리면 누를 수 있는 곳에서 손가락 커서와 이름표가 나옵니다. 방이 열린 뒤에 남던 「첫 정리」 칸을 없애고, 「방 안의 자리」 판은 접을 수 있게 했습니다.'],
    ['11.28', '방 화면을 게임 화면처럼 정리했습니다. 목표는 왼쪽 위, 메뉴는 오른쪽 위에 모으고 단추에 그림을 넣었습니다. 말풍선 위에 지금 쓰는 조작(마우스·손가락·Esc 키)을 작은 칩으로 보여 주고, 조작법 창에 화면 읽는 법을 더했습니다. 작품 목록 창이 열리지 않던 오류도 고쳤습니다.'],
    ['11.29', '설정 창을 만들었습니다. 조작(마우스·키보드·터치), 소리(전체 음량·효과음·영상 소리), 화면(16:9 맞춤·글자 크기·움직임 줄이기)을 나눠서 고르고, 처음 들어오면 조작 방식부터 고릅니다. 키보드(방향키·WASD·Enter·Esc)만으로도 방을 끝까지 정리할 수 있고, 화면은 1920×1080 기준으로 맞춰 보입니다.'],
    ['11.29', '키보드 방식에서 키를 바꿀 수 있습니다. 설정의 조작 분류에서 위·아래·왼쪽·오른쪽·확인·뒤로·준희 안내 키를 골라 정하고, 처음 값으로 되돌릴 수 있습니다.'],
    ['11.29', '화면 색을 파란 계열로 바꾸고 모서리를 둥글게 했습니다. 위쪽에 준희 안내 단추를 달아, 막히면 지금 할 일을 쉬운 말로 알려 줍니다. 창문 열기는 넘길 수 있고, 블라인드와 문은 천천히 열립니다.'],
    ['11.29', '작품 목록에 이름으로 찾기와 종류별 개수를 넣고, 방 안의 자리 판에는 방 이름보다 작품 이름이 먼저 보이게 했습니다. 작품 설명 글을 쉬운 말로 다시 썼습니다.'],
  ];
  // 지금 버전의 변경점(맨 위)과 앞으로의 예정
  const NOW_NOTES = [
    '표지 아래 가장자리에 버전과 UID를 넣었습니다. 버전을 누르면 이 패치 노트가, UID를 누르면 내 기록이 열립니다.',
    '내 기록: 정리한 곳(열 곳)과 방명록을 볼 수 있습니다.',
    '방명록: 작품을 세 곳 정리하면 후기, 불편한 점, 인사를 남길 수 있고 준희가 알려 줍니다. 지금은 쓴 기기에만 저장됩니다.',
    '설정에 「기록」을 넣었습니다. 이름을 정하고, 진행도와 UID를 처음부터 다시 시작할 수 있습니다. 방명록은 그대로 남습니다.',
    '깨우기를 누르면 칸이 파랗게 바뀌며 방이 깨어납니다.',
    '우회선에 이야기 소개(서린, 율목교 하부, 할 일)를 넣었습니다. 작품 설명도 새로 썼습니다.',
    '우회선·탐정 사무소 A·B·C·멜루·캠퍼스 마켓에서 게임 안에서 바로 나갈 수 있게 나가기를 달았습니다.',
    '이모지와 장식 기호를 걷어 내고, 제각각이던 글자 크기를 몇 가지로 맞췄습니다.',
    '낮과 밤: 정리한 곳이 두 곳 늘 때마다 1일차 밤, 2일차 낮·밤, 3일차 낮·밤으로 하루가 흐르고, 창밖 도시가 바뀝니다. 방의 빛도 낮에는 밝고 따뜻하게, 밤에는 어둡고 푸르게 달라집니다. 작품은 언제든 열려 있습니다.',
    '대학생들의 일상: 장소마다 뜻을 붙이고(테이블은 공부, 액자는 수업, 카운터는 쉬는 시간) 화면 아래 한 줄이 지금 보이는 일을 알려 줍니다. 테이블에는 스탠드가, 액자에는 칠판이, 카운터에는 커피 머신이 생겼습니다.',
    'UID는 8000으로 시작하는 8자리로 바꿨습니다.',
    '설정의 「기록」에 「새로고침하면 처음부터」를 넣었습니다. 켜 두면 F5를 누를 때마다 정리한 곳이 비워지고 UID가 새로 나옵니다. 방명록은 그대로 남습니다.',
    '엔딩: 모든 작품을 정리하고 아침을 맞으면 내 기록에서 「엔딩 보기」가 열립니다. 2D 준희와 3D 준희, 지나온 작품, 작품마다의 인사가 이어지고 닫을 때까지 반복됩니다.',
    '탐정 사무소 A·B·C: 아서와 에리가 걸을 때 골반이 돌고 가슴이 반대로 돌며 머리는 앞을 보고, 팔이 두 다리에 맞춰 흔들리도록 고쳤습니다. 몸이 살짝 앞으로 기웁니다.',
    '아쿠아: 작품 설명과 기획서에서 「여성형」 표현을 뺐습니다.',
    '짧은 관람은 탐정 사무소부터 시작합니다. 일루지오와 나의 그림자는 자리 목록과 작품 목록의 뒤쪽으로 옮겼습니다.',
    '「마중」은 「전하지 못한 말」로 이름을 바꿨습니다. CHECKMATE HEART·보이지 않는 벽·대학교 홍보영상·메기도레이도 작품 목록 뒤쪽으로 옮겼습니다.',
    '나의 그림자 영상을 앞부분을 줄이지 않은 원래 길이(42초)로 되돌렸습니다.',
    '탐정 사무소 A·B·C: 아서와 에리의 다리에 무릎 모양을 만들었습니다. 걸을 때 무릎이 굽는 모습이 보입니다.',
    '탐정 사무소 A·B·C: 걸을 때 무릎이 거꾸로 굽고 발목이 무릎처럼 꺾이던 것을 고쳤습니다. 서 있는 다리가 늘 많이 굽어 있던 것도 줄였습니다.',
    '나의 그림자: 영상의 소리를 줄이고 다듬었습니다. 앞부분은 전시실 공기와 실제 동작 소리만 남기고, 음악은 벽이 터지는 순간부터 들어옵니다.',
    '나의 그림자: 도둑이 진열장으로 걸어갈 때 갑자기 몸을 숙이고 기어가다 벌떡 일어나던 동작을 없애고, 루비를 보며 곧게 서서 걸어가게 고쳤습니다. 진열장 앞에서도 까닭 없이 웅크리던 동작을 없앴습니다. 루비를 살피다 자물쇠 레버를 당기고, 유리가 그대로인 것을 확인한 뒤 주먹으로 깨 루비를 챙겨 도망칠 자세로 이어지게 고쳤습니다.',
    '탐정 사무소 B: 대기실과 편성을 서로 다른 화면으로 나눴습니다. 대기실에서는 찾아온 친구와 모습 단계를 보고, 편성에서는 함께 갈 팀을 고릅니다. 친구 설명이 길어도 글씨가 세로로 쪼개지지 않게 고쳤고, 결과 화면의 문구는 가운데로 맞췄습니다.',
    '일루지오와 나의 그림자는 작품 목록의 맨 끝으로 옮겼고, 창을 열 때 필요한 앞의 여섯 곳에서도 뺐습니다. 이제 탐정 사무소·활자·우회선·아쿠아·헬로키티·드림랜드를 정리하면 아침을 맞습니다.',
    '탐정 사무소 B: 인물마다 선봉·지원·회복·시야·제압·차단의 자리와 색을 붙였고, 아서의 돋보기 조준과 에리의 수첩 분석은 서로 다른 모양의 효과로 보이게 했습니다.',
    '준희가 처음 다섯 자리(탐정·활자·우회선·헬로키티·드림랜드)에 들어서면, 처음 기획의 캡슐 세계에서 지금 모습으로 어떻게 바뀌었는지 먼저 알려 줍니다.',
  ];
  const NEXT_NOTES = ['실사 준희가 나오는 엔딩', '드림랜드로 들어가는 장면', '새 작품'];
  function openNotes() {
    notes.replaceChildren(closeButton(notes), make('h2', '', '패치 노트'));
    notes.setAttribute('aria-labelledby', 'portfolio-notes-title');
    notes.querySelector('h2').id = 'portfolio-notes-title';
    const now = window.RoomVersion;
    notes.append(make('p', 'portfolio-kind', (now?.full ?? '') + ' · 11.30'), make('p', 'portfolio-description', now?.note ?? ''));
    const head = text => make('h3', 'notes-head', text);
    const list = lines => { const ul = make('ul', 'notes-list'); for (const line of lines) ul.append(make('li', '', line)); return ul; };
    notes.append(head('이번에 바뀐 것'), list(NOW_NOTES), head('앞으로'), list(NEXT_NOTES));
    const before = make('details', 'portfolio-notes'); before.append(make('summary', '', '그 전의 수정 기록'));
    const items = make('ul'); for (const [day, text] of [...PATCHES].reverse()) items.append(make('li', '', day + ' · ' + text)); before.append(items);
    notes.append(before);
    notes.showModal(); pushLayer(); notes.querySelector('.portfolio-close')?.focus({preventScroll: true});
  }
  window.RoomNotes = {open: openNotes};
  function openIndex() {
    index.replaceChildren(closeButton(index), make('h2', '', '작품 목록'));
    index.append(make('p', 'portfolio-description', '모든 작품이 여기 있어요. 종류를 고르거나 이름으로 찾아 보세요. 작품은 앞으로도 계속 늘어나요.'));
    // 종류로 보기(처음 오는 사람이 '야간 신호실' 같은 방 이름을 몰라도 고를 수 있게)와 방 자리별 보기를 함께 쓴다
    const GROUPS = {W002: '영상·MV', W004: '영상·MV', W017: '영상·MV', W020: '영상·MV', W023: '영상·MV', W032: '영상·MV', W034: '영상·MV', W037: '영상·MV', W041: '영상·MV',
      W001: '게임·체험', W003: '게임·체험', W005: '게임·체험', W019: '게임·체험', W025: '게임·체험', W029: '게임·체험', W036: '게임·체험',
      W006: '3D·캐릭터', W007: '3D·캐릭터', W008: '3D·캐릭터', W009: '3D·캐릭터', W010: '3D·캐릭터', W011: '3D·캐릭터', W012: '3D·캐릭터', W013: '3D·캐릭터', W030: '3D·캐릭터',
      W014: '디자인·UIUX', W018: '디자인·UIUX', W021: '디자인·UIUX', W031: '디자인·UIUX', W038: '디자인·UIUX', W039: '디자인·UIUX', W040: '디자인·UIUX'};
    const groupOf = work => GROUPS[work.id] || '기타';
    const LATER = new Set(['W002', 'W004', 'W017', 'W020', 'W023', 'W037', 'W041']);   // 아직 다듬는 영상은 목록 뒤쪽에 둔다(번호와 내용은 그대로)
    const rank = w => w.id === 'W004' ? 3 : w.id === 'W002' ? 2 : LATER.has(w.id) ? 1 : 0;   // 일루지오는 완성에 가까워질 때까지 맨 끝, 그림자는 그 앞
    const ordered = [...works].sort((a, b) => rank(a) - rank(b));
    const groupNav = make('nav', 'portfolio-filters portfolio-groups'); groupNav.setAttribute('aria-label', '작품 종류별 보기');
    const nav = make('nav', 'portfolio-filters'); nav.setAttribute('aria-label', '작품 자리별 보기');
    const list = make('div', 'portfolio-grid'); let curStation = '', curGroup = '';
    const search = make('input', 'portfolio-search'); search.type = 'search'; search.placeholder = '작품 이름으로 찾기'; search.setAttribute('aria-label', '작품 이름으로 찾기');
    const found = make('span', 'portfolio-found'); found.setAttribute('aria-live', 'polite');
    const searchBox = make('div', 'portfolio-searchbox'); searchBox.append(search, found);
    search.addEventListener('input', () => render());
    const render = () => {
      const word = search.value.trim().toLowerCase();
      const shown = ordered.filter(work => (!curStation || work.station === curStation) && (!curGroup || groupOf(work) === curGroup) &&
        (!word || (work.title + ' ' + work.kind + ' ' + (work.description || '')).toLowerCase().includes(word)));
      list.replaceChildren(...shown.map(work => { const c = card(work); c.dataset.group = groupOf(work); return c; }));
      if (!shown.length) list.replaceChildren(make('p', 'portfolio-description', '찾는 작품이 없어요. 다른 종류를 누르거나 이름을 바꿔 보세요.'));
      found.textContent = shown.length + '개';
      for (const button of nav.children) button.setAttribute('aria-pressed', String(button.dataset.station === curStation));
      for (const button of groupNav.children) button.setAttribute('aria-pressed', String(button.dataset.group === curGroup));
    };
    for (const group of ['', '영상·MV', '게임·체험', '3D·캐릭터', '디자인·UIUX']) {
      const total = group ? works.filter(work => groupOf(work) === group).length : works.length;
      const button = make('button', '', group || '전체'); button.append(make('span', 'count', String(total)));
      button.type = 'button'; button.dataset.group = group;
      button.addEventListener('click', () => { curGroup = group; render(); }); groupNav.append(button);
    }
    for (const station of ['', ...new Set(ordered.map(work => work.station))]) {
      const button = make('button', '', station ? titleForStation(station) : '모든 자리');
      button.type = 'button'; button.dataset.station = station;
      button.addEventListener('click', () => { curStation = station; render(); if (station) window.RoomJunhee?.go(station); }); nav.append(button);   // 자리를 고르면 준희도 그 자리 앞으로
    }
    index.querySelector('h2').id = 'portfolio-index-title';
    index.setAttribute('aria-labelledby', 'portfolio-index-title');
    const byPlace = make('details', 'portfolio-notes'); byPlace.append(make('summary', '', '방 안의 자리로 찾기 (누르면 준희가 그 자리로 가요)'), nav);
    index.append(searchBox, make('p', 'portfolio-filter-label', '종류'), groupNav, byPlace, list); render(); index.showModal(); pushLayer();
  }
  document.addEventListener('click', event => {
    if (!event.target.closest('#worlds, [data-cover-action="worlds"]')) return;
    event.preventDefault(); event.stopImmediatePropagation(); openIndex();
  }, true);
  document.addEventListener('click', event => {   // 표지 아래 가장자리의 버전 글자: 패치 노트
    if (!event.target.closest('[data-meta="ver"]')) return;
    event.preventDefault(); event.stopImmediatePropagation(); openNotes();
  }, true);

  // 표지: 불러오는 동안은 안내 문구를 바꿔서 눌러도 안 되는 단추가 고장난 것처럼 보이지 않게 한다
  const coverNote = document.querySelector('.cover-note'), coverBox = document.querySelector('.cover-touch');
  if (coverNote && coverBox) {
    const covers = [...document.querySelectorAll('[data-cover-action]')];
    const sync = () => { const ready = covers.every(button => !button.disabled); coverNote.textContent = '준희의 방을 불러오는 중이에요…'; coverNote.hidden = ready; };   // 다 불러오면 안내는 사라지고 표지 그림만 남는다
    new MutationObserver(sync).observe(coverBox, {attributes: true, subtree: true, attributeFilter: ['disabled']}); sync();
  }
  // 방 안 머리말: 작품의 세계(전체 작품)와 기획 의도를 표지가 아니라 안쪽에서 바로 연다
  const all = make('button', '', '작품 목록');
  all.id = 'portfolio-open'; all.type = 'button'; all.title = '전체 작품 보기';
  all.addEventListener('click', () => openIndex());
  const svgIcon = (d) => { const ns = 'http://www.w3.org/2000/svg', s = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); return s; };
  const labelOf = (text) => { const s = document.createElement('span'); s.className = 'lab'; s.textContent = text; return s; };
  all.replaceChildren(svgIcon('M8 7h12M8 12h12M8 17h12M4 7h.01M4 12h.01M4 17h.01'), labelOf('작품 목록'));
  const intent = make('button', '', '기획 의도');
  intent.id = 'concept-open'; intent.type = 'button'; intent.title = '기획 의도 보기';
  intent.replaceChildren(svgIcon('M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7'), labelOf('기획 의도'));
  intent.addEventListener('click', () => document.getElementById('concept')?.click());
  document.querySelector('.stage-tools').prepend(all, intent);

  const original = gallery.renderWork;
  gallery.renderWork = (body, id, onExperience) => {
    original(body, id, onExperience);
    const stationWorks = works.filter(work => work.station === id);
    const section = make('section', 'portfolio-station');
    section.append(make('h3', '', titleForStation(id) + '에서 이어지는 작품'));
    const list = make('div', 'portfolio-grid'); list.append(...stationWorks.map(work => card(work))); section.append(list);
    body.append(section);
  };
})();
