
'use strict';
(() => {
  const $ = (s) => document.getElementById(s);
  const asset = (name) => window.RoomPack?.asset(name) ?? ('assets/'+name);
  const ui = Object.fromEntries([
    'cover','play','viewport','room-canvas','scene-fallback','wake','concept','worlds','back',
    'sound','skip','loading','title-motion','wake-cue','paper','tray','dialogue','speech','speaker',
    'task-main','task-extra','quest','quest-title','quest-detail','counter','wrong-place',
    'film','projector','theater-video','theater-file',
    'info','info-heading','info-content',
    'gallery','gallery-cards','gallery-count','gallery-dawn','gallery-return','exhibit-target',
    'work-view','work-title','work-body','route-description','route-next',
    'options-open','prompts','hover-tag','gallery-fold','guide-card','guide-open',
  ].map((id) => [id,$(id)]));
  const reduced = {get matches() { return window.RoomOptions.reduceMotion(); }};   // 설정의 '움직임 줄이기'와 기기 설정을 함께 따른다
  const key = 'MyRoom.FirstSort.1';
  const OPEN_LINE = {Shadow:'블라인드를 올리고 있어요.',Dream:'회랑 문을 열고 있어요.'};   // 물건을 놓는 게 아니라 여는 동작은 말도 다르게
  let phase = 'cover';
  let stage = null;
  let stageLoading;
  let run = 0;
  let completed = false;
  let filmMounted = false;
  let exhibitProgress = {};
  let dawn = false;
  let activeExhibit = null;
  const gallery = window.RoomGallery;
  const shortRoute = ['Detective','Type','Signal','Aqua'];
  let routeStop = -1;
  let saved = false;
  let muted = !window.RoomOptions.get().soundOn;
  let noticeTimer;
  let resetFocus = false;
  let movieURL = null;
  const video = ui['theater-video'];
  video.volume=.65;
  video.poster=asset('Illusio_Poster.jpg');
  const movieFile = ui['theater-file'];
  const bundledMovie='assets/Illusio_Film.mp4';
  const localScreening=/^https?:$/.test(location.protocol) && location.hostname==='127.0.0.1';
  const defaultMovie=() => bundledMovie;

  function loadPreferences() {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        const progress = JSON.parse(raw);
        completed = progress?.version === 1 && progress?.firstNoteSorted === true;
        filmMounted = completed && progress?.theaterFilmMounted === true;
        if(completed) {
          for(const [id,entry] of Object.entries(gallery.objects)) {
            if (!entry.steps) continue;
            const count=progress.exhibits?.[id];
            if(Number.isInteger(count)&&count>0) exhibitProgress[id]=Math.min(count,entry.steps.length);
          }
          const savedStop=progress.routeStop;
          if(Number.isInteger(savedStop) && savedStop>=0 && savedStop<=shortRoute.length &&
            shortRoute.slice(0,savedStop).every(isSorted)) routeStop=savedStop;
          dawn = progress.dawn === true && (gallery.main.every(isSorted) || ['Detective','Type','Signal','Aqua','Shadow','Illusio'].every(isSorted));   // 예전 여섯 곳으로 아침을 맞은 기록도 그대로 둔다
        }
        saved = completed;
      }
    } catch { saved = false; }
  }
  loadPreferences();

  function save() {
    try {
      const raw = JSON.stringify({version:1,firstNoteSorted:completed,theaterFilmMounted:filmMounted,
        exhibits:exhibitProgress,dawn,routeStop});
      localStorage.setItem(key,raw);
      saved = localStorage.getItem(key) === raw;
    } catch { saved = false; }
    document.body.dataset.persist = saved ? 'ok' : 'unavailable';
    refreshNews();
    refreshDay();
  }

  const clips = new Map();
  function playSound(name) {
    const level = window.RoomOptions.volume('sfx');   // 설정의 전체 음량 × 효과음 음량
    if (muted || level <= 0) return;
    if (!clips.has(name)) {
      const clip = new Audio(asset('Audio_' + name + '.wav'));
      clip.preload = 'auto';
      clips.set(name,clip);
    }
    const audio = clips.get(name);
    audio.volume = .42 * level;
    audio.currentTime = 0;
    audio.play().catch(() => {});
  }

  const ICONS = {
    soundOn:'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
    soundOff:'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
    mouse:'M12 3a6 6 0 0 0-6 6v6a6 6 0 0 0 12 0V9a6 6 0 0 0-6-6zM12 3v7M6 10h12',
    touch:'M9 12V6a1.5 1.5 0 0 1 3 0v5M12 11a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-.5A6 6 0 0 1 7 18.4L5.2 14.6a1.5 1.5 0 0 1 2.5-1.6L9 14.5',
  };
  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 24 24'); svg.setAttribute('class','ico'); svg.setAttribute('aria-hidden','true');
    const path = document.createElementNS(ns,'path'); path.setAttribute('d',ICONS[name]); svg.append(path);
    return svg;
  }

  function soundControls() {
    const filmLevel = window.RoomOptions.volume('film');   // 설정의 전체 음량 × 영상 소리 음량
    video.muted=muted; video.volume=.65*filmLevel;
    for (const workVideo of ui['work-body'].querySelectorAll('video')) { workVideo.muted=muted; workVideo.volume=filmLevel; }
    const soundLabel = document.createElement('span'); soundLabel.className = 'lab'; soundLabel.textContent = muted ? '소리 꺼짐' : '소리 켜짐';
    ui.sound.replaceChildren(icon(muted ? 'soundOff' : 'soundOn'),soundLabel);   // 지금 상태를 그림과 글자로 보여 준다
    ui.sound.dataset.muted = String(muted);
    ui.sound.title = muted ? '소리가 꺼져 있어요. 누르면 켜요' : '소리가 켜져 있어요. 누르면 꺼요';
    ui.sound.setAttribute('aria-pressed',String(muted));
  }
  soundControls();
  ui.sound.addEventListener('click',() => window.RoomOptions.set({soundOn:muted}));   // 꺼져 있으면 켜고, 켜져 있으면 끈다
  window.RoomOptions.subscribe((state) => {
    muted = !state.soundOn;
    if (muted) clips.forEach((a) => a.pause());
    soundControls();
    refreshPrompts();
  });
  window.addEventListener('roomoptions:testsound',() => playSound('Ready'));

  let fastForward = false;   // 「넘기기」를 누르면 지금 하는 연출을 바로 끝 장면으로 보낸다
  const animate = async (duration, step, serial=run) => {
    if (serial !== run) return false;
    if (!duration) { step(1); return serial === run; }
    const started = performance.now();
    return new Promise((resolve) => {
      function loop(now) {
        if (serial !== run) return resolve(false);
        const t = fastForward ? 1 : Math.min(1,Math.max(0,(now-started)/duration));
        step(t);
        if (t < 1) requestAnimationFrame(loop);
        else resolve(true);
      }
      requestAnimationFrame(loop);
    });
  };

  function makeStillStage() {
    const backdrop = ui['scene-fallback'];
    let current;
    const show = (name) => {
      if (name === current) return;
      current = name;
      backdrop.style.backgroundImage = 'url("' + asset('Stage_' + name + '.jpg') + '")';
    };
    const point = (object) => ({ x: ui.viewport.clientWidth*({film:.39,projector:.56,paper:.38,tray:.63,head:.54}[object]),
      y: ui.viewport.clientHeight*(object==='head' ? .39 : .56) });
    document.body.dataset.render = 'stills';
    ui['room-canvas'].hidden = true;
    backdrop.hidden = false;
    show('Sleep');
    return {
      ready:Promise.resolve(),reset(){show('Sleep');},
      intro(p){show(p<.19?'Sleep':p<.67?'Rise':'FirstTask');},lift(){show('FirstTask');},
      place(p){if(p>.65)show('Organized');},done(){show('Organized');},
      point,hit(){return null;},size(){},onUpdate(){},theaterView(){show('Organized');},
      seatView(){show('Organized');},filmPick(){},filmLoad(){},screening(){},screeningPoster(){},redraw(){},
      galleryReset(){},visit(){show('Organized');},place(){show('Organized');return false;},exhibitMotion(){},
      exhibitPoint(){return {x:ui.viewport.clientWidth*.53,y:ui.viewport.clientHeight*.49};},
      exhibitProgress(progress,day,sun){backdrop.style.filter=(sun ?? (day?1:0))?'brightness(1.36) saturate(.91)':'none';}, sky(sun){backdrop.style.filter=sun?'brightness(1.36) saturate(.91)':'none';},
      dawnJourney(t){backdrop.style.filter='brightness('+(1+.36*t)+')';}, dawnOverview(){},
    };
  }

  async function loadStage() {
    try {
      stage = window.RoomStage.create(ui['room-canvas'],ui.viewport);
      stage.onUpdate(updateTargets);
      await stage.ready;
    } catch (error) {
      console.warn('Room switched to saved scene views.', error.message);
      stage = makeStillStage();
    }
    document.body.dataset.sceneReady = 'true';
    return stage;
  }

  async function prepare() {
    stageLoading ??= loadStage();
    await stageLoading;
    stage.size();
    return stage;
  }

  function updateTargets() {
    if (!stage || ui.play.hidden) return;
    for (const id of ['paper','tray','film','projector','exhibit-target']) {
      const btn = ui[id];
      if (btn.hidden) continue;
      const point = id==='exhibit-target'
        ? stage.exhibitPoint(markerStep()?.[2],phase!=='exhibit-ready')
        : stage.point(id);
      if (!point) continue;
      const x = Math.min(ui.viewport.clientWidth-75,Math.max(75,point.x));
      const stageLayout = document.body.dataset.layout === 'stage', unit = ui.viewport.clientWidth / 1920;
      let ceiling=ui.viewport.clientHeight-(stageLayout ? 90*unit : innerWidth<=640?175:140);
      if((id==='exhibit-target' || stageLayout) && !ui.dialogue.hidden) {
        const frame=ui.viewport.getBoundingClientRect();
        const bubble=ui.dialogue.getBoundingClientRect();
        const top=ui.prompts.childElementCount ? Math.min(bubble.top,ui.prompts.getBoundingClientRect().top) : bubble.top;
        if(x+frame.left>bubble.left-75 && x+frame.left<bubble.right+75) {
          ceiling=Math.min(ceiling,top-frame.top-14);
        }
      }
      const y = Math.min(ceiling,Math.max(stageLayout ? Math.max(100,170*unit) : 120,point.y));
      btn.style.left = x + 'px';
      btn.style.top = y + 'px';
    }
  }
  window.addEventListener('resize',updateTargets,{passive:true});
  // 작품 자리 판이 대화창에 가려지지 않게, 대화창 높이를 CSS 변수로 알려 준다
  if (window.ResizeObserver) new ResizeObserver(() => ui.viewport.style.setProperty('--dlg-h',ui.dialogue.offsetHeight+'px')).observe(ui.dialogue);

  // 조작 안내: 게임 화면처럼 지금 쓰는 조작(마우스·키보드·손가락)을 키캡 칩으로 대화창 위에 보여 준다. 조작 방식은 설정에서 고른다
  const shortScreen = window.matchMedia('(max-height:560px)');
  const mainLabel = () => ui['task-main'].hidden ? '' : ui['task-main'].textContent.trim();
  function promptsFor(value) {
    const control = window.RoomOptions.get().control;
    if (control === 'keyboard') {
      const enter = (fallback) => ['enter',mainLabel() || fallback];
      const table = {
        find:[enter('기획 메모 집기')],
        holding:[enter('자료함에 넣기'),['esc','집기 취소']],
        result:[['arrows','자리 고르기'],['enter','그 자리로 가기'],['esc','설정']],
        theater:[enter('필름 릴 집기'),['esc','방 전체 보기']],
        'theater-load':[enter('영사기에 장착'),['esc','릴 내려놓기']],
        'theater-ready':[enter('객석에 앉기'),['esc','방 전체 보기']],
        'theater-viewing':[enter('재생·멈춤'),['esc','영사대로 돌아가기']],
        'exhibit-ready':[enter('물건 집기'),['esc','방 전체 보기']],
        'exhibit-holding':[enter('제자리에 놓기'),['esc','내려놓기']],
        'exhibit-sorted':[enter('작품 열기'),['esc','방 전체 보기']],
      };
      const list = table[value] ?? [];
      return shortScreen.matches ? list.slice(0,1) : list;
    }
    const touch = control === 'touch';
    const main = (text) => [touch ? 'touch' : 'mouse',text];
    const esc = (text) => touch ? null : ['esc',text];
    let list;
    switch (value) {
      case 'find': list = [main('책상 위 파란 이름표를 눌러요')]; break;
      case 'holding': list = [main('보라색 자료함을 눌러 넣어요'),esc('집기 취소')]; break;
      case 'result': list = [main('왼쪽 목록이나 방 안의 자리를 눌러요'),esc('설정')]; break;
      case 'theater': list = [main('파란 이름표를 눌러요'),esc('방 전체 보기')]; break;
      case 'theater-load': list = [main('영사기의 파란 이름표를 눌러요'),esc('릴 내려놓기')]; break;
      case 'theater-ready': list = [main('"객석에 앉기"를 눌러요'),esc('방 전체 보기')]; break;
      case 'theater-viewing': list = [main('아래 파란 버튼으로 재생·멈춤'),esc('영사대로 돌아가기')]; break;
      case 'exhibit-ready': list = [main('파란 이름표를 눌러요'),esc('방 전체 보기')]; break;
      case 'exhibit-holding': list = [main('이름표를 눌러 제자리에 놓아요'),esc('내려놓기')]; break;
      case 'exhibit-sorted': list = [main('"작품 열기"를 눌러요'),esc('방 전체 보기')]; break;
      default: list = [];
    }
    list = list.filter(Boolean);
    return shortScreen.matches ? list.slice(0,1) : list;
  }
  const keyName = (kind) => kind === 'mouse' ? '마우스' : kind === 'touch' ? '손가락' :
    kind === 'esc' ? window.RoomOptions.keyLabel('back').split(' · ')[0] :
    kind === 'enter' ? window.RoomOptions.keyLabel('confirm').split(' · ')[0] : window.RoomOptions.keyLabel('move');   // 설정에서 바꾼 키가 칩에 그대로 나온다
  let promptsActive = false;
  function renderPrompts(value) {
    const chips = value && window.RoomOptions.get().hints ? promptsFor(value).map(([kind,text],index) => {
      const chip = document.createElement('span'); chip.className = 'pchip' + (value === 'find' && index === 0 ? ' pulse' : '');
      const key = document.createElement('span'); key.className = 'pkey ' + kind;
      if (kind === 'mouse' || kind === 'touch') key.append(icon(kind));
      key.append(keyName(kind));
      const label = document.createElement('span'); label.textContent = text;
      chip.append(key,label);
      return chip;
    }) : [];
    ui.prompts.replaceChildren(...chips);
  }
  const refreshPrompts = () => renderPrompts(promptsActive ? phase : '');

  function showPhase(value) {
    phase = value;
    document.body.dataset.phase = value;
    ui['title-motion'].hidden = value !== 'title';
    ui.skip.hidden = !['waking','title','dawn'].includes(value);
    ui.skip.textContent = value === 'dawn' ? '창 열기 넘기기' : '넘기기';
    ui.loading.hidden = value !== 'loading';
    const inTheater = value === 'theater' || value.startsWith('theater-');
    const inExhibit = value.startsWith('exhibit-');
    const atWindow = value === 'dawn';
    const active = inTheater || inExhibit || atWindow || ['find','lifting','holding','placing','lighting','result'].includes(value);
    ui.quest.hidden = !active || value === 'result';   // 방이 열린 뒤에는 '첫 정리' 칸을 치운다(작품 자리 판에 진행이 따로 있다)
    ui.dialogue.hidden = !active;
    promptsActive = active; renderPrompts(active ? value : '');
    ui['hover-tag'].hidden = true;
    ui.paper.hidden = value !== 'find';
    ui.tray.hidden = value !== 'holding';
    ui.film.hidden = value !== 'theater';
    ui.projector.hidden = value !== 'theater-load';
    ui.gallery.hidden = value!=='result';
    ui['gallery-return'].hidden = !inExhibit || !['exhibit-ready','exhibit-holding','exhibit-sorted'].includes(value);
    ui['exhibit-target'].hidden = !['exhibit-ready','exhibit-holding','exhibit-sorted'].includes(value) || !markerStep();
    video.hidden = value !== 'theater-viewing';
    ui.quest.dataset.complete = String(inTheater ? filmMounted : completed);
    ui.counter.textContent = ui.quest.dataset.complete === 'true' ? '1 / 1' : '0 / 1';
    ui['quest-title'].textContent = inTheater ? '마술 극장' : '첫 정리';
    ui['quest-detail'].textContent = inTheater ?
      (filmMounted ? '필름 장착 완료' : '영사기에 필름 장착하기') :
      (completed ? '기획 메모 정리 완료' : value === 'holding' ? '자료함에 넣기' : '흩어진 기획 메모');
    if(atWindow) {
      ui['quest-title'].textContent='아침 창가';
      ui['quest-detail'].textContent='창 열기';
      ui.counter.textContent='6 / 6';
    }
    if(inExhibit && activeExhibit) {
      const entry=gallery.objects[activeExhibit], current=currentStep();
      ui['quest-title'].textContent=entry.zone;
      const placed=exhibitProgress[activeExhibit]||0;
      ui.counter.textContent=placed+' / '+entry.steps.length;
      ui.quest.dataset.complete=String(isSorted(activeExhibit));
      ui['quest-detail'].textContent=isSorted(activeExhibit)?'정리 완료':entry.work;
      ui['exhibit-target'].lastElementChild.textContent=current
        ? current[phase==='exhibit-holding'?1:0] : '작품 열기';
    }
    document.body.dataset.filmMounted=String(filmMounted);
    updateTargets();
    if (value === 'cover') toggleGuide(false); else renderGuide();
  }

  function say(message, primary=null, extra=null) {
    ui.speech.textContent = message;
    ui.speech.classList.remove('ba-new'); void ui.speech.offsetWidth; ui.speech.classList.add('ba-new');
    const face = document.getElementById('portrait');   // 말하는 사람이 보이도록 2D 준희 얼굴(잠깸 / 메모 정리 / 안내)
    if (face) face.src = 'assets/Junhee_face_' + (phase==='find' ? 'wake' : ['lifting','holding','placing','lighting'].includes(phase) ? 'sort' : 'guide') + '.jpg';
    for (const [id, act] of [['task-main',primary],['task-extra',extra]]) {
      const button = ui[id];
      button.hidden = !act;
      button.textContent = act?.[0] ?? '';
      button.onclick = act?.[1] ?? null;
    }
    refreshPrompts();   // 키보드 방식의 안내 칩은 지금 파란 버튼의 글자를 따라간다
    renderGuide();
  }

  function showResult(restored=false) {
    showPhase('result');
    activeExhibit=null;
    refreshGallery();
    if(dawn) stage?.dawnOverview();
    document.body.dataset.roomChanged = 'true';
    const hint = dawn ? (sunNow() ? '아침이네요. 정리한 자리에서 작품을 다시 볼 수 있어요.' : '창문이 열려 있어요. 정리한 자리에서 작품을 다시 볼 수 있어요.') :
      gallery.main.every(isSorted) ? '여섯 자리에 불이 켜졌어요. 같이 창을 열어요.' :
      restored ? '왼쪽에서 가 보고 싶은 자리를 골라요.' :
      '메모를 정리했어요. 원래 이 방은 코인으로 캡슐을 뽑아 세계를 만나는 방이었는데, 지금은 자리를 하나씩 정리하며 만나요. 「짧은 관람 시작」을 누르면 네 곳을 5분쯤 안내해 드릴게요.';
    say(hint + (saved ? '' : ' 이 브라우저에서는 진행을 저장하지 못했어요.'),
      ['극장 가까이 보기',openTheater],['처음부터 다시',replay]);
    (routeStop>=0 || window.RoomOptions.get().control==='keyboard' ? ui['route-next'] : ui['task-main']).focus({preventScroll:true});   // 키보드 방식은 자리 목록 맨 위(짧은 관람)에서 시작한다
  }

  function isSorted(id) {
    if(id==='Illusio') return filmMounted;
    return (exhibitProgress[id]||0)>=gallery.objects[id].steps.length;
  }
  const dayPill = document.getElementById('day-pill'), daySlate = document.getElementById('day-slate');
  const daySlot = () => window.RoomDay.info(window.RoomProgress.done(),window.RoomProgress.total());
  const sunNow = () => daySlot().sun;
  let slateTimer;
  function showSlate(slot) {   // 날짜가 바뀔 때 잠깐 뜨는 알림(누르거나 기다릴 필요 없음)
    if (!daySlate || ui.play.hidden) return;
    daySlate.querySelector('.ds-day').textContent = slot.end ? '모두 정리' : slot.day + '일차';
    daySlate.querySelector('.ds-part').textContent = slot.part;
    window.RoomDay.draw(daySlate.querySelector('.ds-view'),slot.sun);
    daySlate.querySelector('.ds-line').textContent = slot.line;
    daySlate.hidden = false; daySlate.classList.remove('on'); void daySlate.offsetWidth; daySlate.classList.add('on');
    clearTimeout(slateTimer);
    slateTimer = setTimeout(() => { daySlate.hidden = true; daySlate.classList.remove('on'); },reduced.matches ? 1800 : 3300);
  }
  function refreshDay() {   // 정리한 곳 수에 맞춰 날짜 표시·창밖·방 빛을 바꾼다(연출일 뿐 작품은 언제든 열린다)
    const slot = daySlot();
    if (dayPill) dayPill.textContent = window.RoomDay.label(slot);
    stage?.sky?.(slot.sun,dawn ? 1 : 0);
    const seen = window.RoomDay.seen();
    if (seen === null || slot.index < seen) window.RoomDay.setSeen(slot.index);
    else if (slot.index > seen) { window.RoomDay.setSeen(slot.index); showSlate(slot); }
  }
  window.RoomProgress = {   // 내 기록(profile.js)과 준희 안내가 같은 진행 상황을 읽는다
    items: () => Object.entries(gallery.objects).map(([id,entry]) => ({id,label:entry.label,on:isSorted(id),main:gallery.main.includes(id)})),
    done: () => Object.keys(gallery.objects).filter(isSorted).length,
    total: () => Object.keys(gallery.objects).length,
    dawn: () => dawn,
  };
  function currentStep() {
    return activeExhibit ? gallery.objects[activeExhibit].steps[exhibitProgress[activeExhibit]||0] : null;
  }
  function markerStep() {
    return currentStep() || (activeExhibit ? gallery.objects[activeExhibit].steps.at(-1) : null);
  }
  function refreshGallery() {
    const count=gallery.main.filter(isSorted).length;
    ui['gallery-count'].textContent='정리 '+count+' / '+gallery.main.length;
    ui['gallery-dawn'].hidden=dawn || count!==gallery.main.length;
    ui['gallery-cards'].replaceChildren();
    gallery.showCards(ui['gallery-cards'],isSorted,selectExhibit);
    refreshRoute();
    document.body.dataset.day=dawn?'morning':'night';
    document.body.dataset.exhibits=String(count);
    stage?.exhibitProgress(exhibitProgress,dawn,sunNow());
  }
  function refreshRoute() {
    const first = routeStop<0;
    const finished = routeStop===shortRoute.length;
    const next = gallery.objects[shortRoute[routeStop]];
    ui['route-description'].textContent = first ? '네 곳을 약 5분 동안 둘러봐요.' :
      finished ? '네 곳을 모두 둘러봤어요.' : (routeStop+1)+' / '+shortRoute.length+' · '+next.work;
    ui['route-next'].textContent = first ? '짧은 관람 시작' :
      finished ? '다시 둘러보기' : '다음 · '+next.zone;
  }
  function openRouteStop() {
    if(phase!=='result') return;
    if(routeStop<0 || routeStop===shortRoute.length) {
      routeStop=0;
      save();
    }
    void selectExhibit(shortRoute[routeStop]);
  }
  function completeRouteStop(id) {
    if(shortRoute[routeStop]!==id || !isSorted(id)) return;
    routeStop+=1;
    save();
  }
  // 작품의 세계 목록에서 자리나 작품을 고르면 준희가 그 자리 앞으로 옮겨 선다(첫 정리를 마치고 방이 열린 뒤에만)
  window.RoomJunhee = {go(id) {
    if(phase!=='result' || !stage?.place || !gallery.objects[id] || id==='Illusio') return false;
    return stage.place(id);
  }};
  async function selectExhibit(id) {
    if(phase!=='result') return;
    if(id==='Illusio') return openTheater();
    activeExhibit=id;
    stage.place(id);   // 걷는 동작 없이 선택한 자리 앞으로 바로 옮긴다
    showExhibit();
  }
  function showExhibit() {
    const entry=gallery.objects[activeExhibit], step=currentStep();
    showPhase(step?'exhibit-ready':'exhibit-sorted');
    if(step) {
      say((entry.origin && !exhibitProgress[activeExhibit] ? entry.origin + ' ' : '') + entry.guide,[step[0],exhibitAction],['바로 관람',openActiveWork]);   // 처음 들어선 자리에서는 초안 때의 모습을 먼저 알려 준다
    } else {
      say(entry.finished,['작품 열기',openActiveWork],['방 전체 보기',returnFromExhibit]);
    }
  }
  function openActiveWork() {
    const id=activeExhibit;
    if(!id || !['exhibit-ready','exhibit-sorted'].includes(phase)) return;
    ui['work-title'].textContent=gallery.objects[id].work;
    gallery.renderWork(ui['work-body'],id,()=>completeRouteStop(id));
    soundControls();
    ui['work-view'].showModal();
  }
  async function exhibitAction() {
    if(phase==='exhibit-sorted') return openActiveWork();
    const step=currentStep();
    if(!step) return;
    if(phase==='exhibit-ready' && step[1]) {
      showPhase('exhibit-moving');
      say(step[0].replace(/집기$/,'들어요.'));
      playSound('Paper');
      if(!await animate(reduced.matches?0:460,t=>stage.exhibitMotion(step[2],t,'hold'))) return;
      showPhase('exhibit-holding');
      say(step[1]+' 버튼을 눌러 주세요.',[step[1],exhibitAction],['내려놓기',cancelExhibitHold]);
    } else if(['exhibit-ready','exhibit-holding'].includes(phase)) {
      showPhase('exhibit-moving');
      const opener = OPEN_LINE[step[2]];
      say(opener ?? '제자리에 맞추고 있어요.');
      if (opener) playSound('Paper');
      if(!await animate(reduced.matches?0:(opener ? 1250 : 740),t=>stage.exhibitMotion(step[2],t))) return;
      exhibitProgress[activeExhibit]=(exhibitProgress[activeExhibit]||0)+1;
      stage.exhibitProgress(exhibitProgress,dawn,sunNow());
      playSound('Ready');
      save();
      showExhibit();
    }
  }
  async function cancelExhibitHold() {
    if(phase!=='exhibit-holding') return;
    const part=currentStep()[2];
    showPhase('exhibit-moving');
    if(await animate(reduced.matches?0:330,t=>stage.exhibitMotion(part,1-t,'hold'))) showExhibit();
  }
  async function returnFromExhibit() {
    if(phase==='exhibit-holding') {
      stage.exhibitProgress(exhibitProgress,dawn,sunNow());
    }
    if(!['exhibit-ready','exhibit-sorted','exhibit-holding'].includes(phase)) return;
    stage.galleryReset();   // 준희는 시작 자리로 바로 돌아온다
    stage.done(1);
    showResult(true);
  }
  async function openDawn() {
    if(phase!=='result' || dawn || !gallery.main.every(isSorted)) return;
    showPhase('dawn');
    say('창가로 가 볼게요.');
    let opened=false;
    fastForward = false;
    const dawnDone = await animate(reduced.matches?0:8150,t=>{
      stage.dawnJourney(t);
      if(!opened&&t>=.56) {
        opened=true;
        playSound('Lamp');
        say(sunNow() ? '창을 열었어요. 아침이 되어 방이 밝아졌어요.' : '창을 열었어요. 밖에는 밤 도시의 불빛이 켜져 있어요.');
      }
    });
    fastForward = false;
    if (!dawnDone) return;
    dawn=true;
    save();
    showResult(true);
  }

  let flashing = false;
  const flashWake = () => new Promise((done) => {   // 표지 깨우기 칸이 파랑으로 바뀌는 짧은 순간
    const buttons = [ui.wake,document.querySelector('.cover-touch-wake')];
    for (const button of buttons) button?.classList.add('pressed');
    window.setTimeout(() => { for (const button of buttons) button?.classList.remove('pressed'); done(); },window.RoomOptions.reduceMotion() ? 0 : 240);
  });
  async function wake(repeat=false) {
    if (phase !== 'cover' && !repeat) return;
    if (!repeat) {
      if (flashing) return;
      flashing = true; await flashWake(); flashing = false;
      if (phase !== 'cover') return;
    }
    if (!repeat && !window.RoomOptions.get().welcomed) {   // 처음 오면 조작 방식부터 고른다(방은 뒤에서 미리 불러온다)
      void prepare();
      await window.RoomOptions.welcome();
      if (phase !== 'cover') return;
    }
    ui['title-motion'].style.removeProperty('opacity');
    ui['wake-cue'].hidden=true;
    const serial = ++run;
    ui.cover.hidden = true;
    ui.play.hidden = false;
    showPhase('loading');
    const view = await prepare();
    if (serial !== run) return;
    view.reset();
    document.body.dataset.roomChanged = 'false';
    refreshDay();
    if (completed && !repeat) {
      view.intro(1);
      view.place(1);
      view.done(1);
      if (filmMounted) view.filmLoad(1);
      showResult(true);
      return;
    }
    showPhase('waking');
    let sounded = false, reacted = false;
    await animate(reduced.matches ? 1150 : 5500,(p) => {
      view.intro(reduced.matches ? (p<.4?0:1) : p);
      if (p >= (reduced.matches ? .24 : .135) && !sounded) {
        sounded = true;
        playSound('Lamp');
      }
      if (p >= (reduced.matches ? .40 : .154) && !reacted) {
        reacted = true;
        const location=view.point('head');
        const cue=ui['wake-cue'];
        cue.style.left=(location?.x ?? ui.viewport.clientWidth*.54)+'px';
        cue.style.top=(location?.y ?? ui.viewport.clientHeight*.39)+'px';
        ui.viewport.style.setProperty('--hx',cue.style.left);   // 깨어나는 장면의 '앗!' 그림이 준희 머리 위치를 따라가게
        ui.viewport.style.setProperty('--hy',cue.style.top);
        cue.hidden=false;
        playSound('Wake');
      }
      if (phase === 'waking' && p >= (reduced.matches ? .40 : .555)) showPhase('title');
      if (phase === 'title' && p >= .9) {
        ui['title-motion'].style.opacity = String(Math.max(0,(1-p)*10));
      }
    },serial);
    if (serial === run) firstTask();
  }

  function firstTask() {
    if (!stage) return;
    ++run;
    ui['title-motion'].style.removeProperty('opacity');
    ui['wake-cue'].hidden=true;
    stage.intro(1);
    stage.lift(0);
    showPhase('find');
    say('앗, 깜빡 잠들었네요. 책상 위에 흩어진 첫 기획 메모부터 집어 볼까요?',
        ['기획 메모 집기',pickup]);
    ui['task-main'].focus({preventScroll:true});
  }

  function message(text) {
    clearTimeout(noticeTimer);
    ui['wrong-place'].textContent = text;
    noticeTimer = setTimeout(() => { ui['wrong-place'].textContent = ''; },2400);
  }
  async function pickup() {
    if (phase !== 'find') return;
    showPhase('lifting');
    say('메모를 집는 중이에요.');
    // At frame 142 the fingers meet the paper. The lift spans frames 132–149.
    let rustled = false;
    if (!await animate(reduced.matches?0:710,(t) => {
      stage.lift(t);
      if (!rustled && t >= 10/17) {
        rustled = true;
        playSound('Paper');
      }
    })) return;
    showPhase('holding');
    say('책상 오른쪽 보라색 자료함을 눌러요. 나중에 다시 펼칠 수 있게요.',
        ['자료함에 넣기',placeNote],['집기 취소',cancelPickup]);
    ui['task-main'].focus({preventScroll:true});
  }

  async function cancelPickup() {
    if (phase !== 'holding') return;
    showPhase('lifting');
    say('메모를 책상 위에 다시 둘게요.');
    if (!await animate(reduced.matches?0:270,(t) => stage.lift(1-t))) return;
    firstTask();
  }

  async function placeNote() {
    if (phase !== 'holding') return;
    showPhase('placing');
    say('메모를 자료함에 놓고 있어요.');
    if (!await animate(reduced.matches?0:1050,(t) => stage.place(t))) return;
    playSound('Ready');
    completed = true;
    save();
    showPhase('lighting');
    say('자료함이 켜졌어요. 길을 따라 불이 들어옵니다.');
    if (!await animate(reduced.matches?0:1550,(t) => stage.done(t))) return;
    showResult();
  }

  async function openTheater() {
    if (phase !== 'result') return;
    showPhase('theater-entering');
    say('영사대로 가 볼까요?');
    if (!await animate(reduced.matches?0:900,(t) => stage.theaterView(t))) return;
    showTheater();
  }

  function showTheater() {
    showPhase(filmMounted?'theater-ready':'theater');
    if (filmMounted) {
      stage.filmLoad(1);
      say('필름이 잘 맞물렸어요. 객석으로 가면 일루지오를 볼 수 있어요.',
        ['객석에 앉기',takeSeat],['방 전체 보기',returnFromTheater]);
    } else {
      stage.filmPick(0);
      say('영사대 왼쪽에 일루지오 필름이 있어요. 릴을 들어 영사기의 빈 축에 끼워 주세요.',
        ['필름 릴 집기',pickFilm],['방 전체 보기',returnFromTheater]);
    }
    ui['task-main'].focus({preventScroll:true});
  }

  async function returnFromTheater() {
    if (!['theater','theater-ready'].includes(phase)) return;
    showPhase('lighting');
    if (!await animate(reduced.matches?0:650,(t) => stage.theaterView(1-t))) return;
    showResult(true);
  }

  async function pickFilm() {
    if (phase !== 'theater') return;
    showPhase('theater-pickup');
    say('필름 릴을 들어요.');
    playSound('Paper');
    if (!await animate(reduced.matches?0:610,(t) => stage.filmPick(t))) return;
    showPhase('theater-load');
    say('릴의 가운데 구멍을 빈 축에 맞추면 돼요.',
      ['영사기에 장착',mountFilm],['릴 내려놓기',putFilmBack]);
    ui['task-main'].focus({preventScroll:true});
  }

  async function putFilmBack() {
    if (phase !== 'theater-load') return;
    showPhase('theater-pickup');
    say('필름 릴을 받침에 다시 놓아요.');
    if (await animate(reduced.matches?0:390,(t) => stage.filmPick(1-t))) showTheater();
  }

  async function mountFilm() {
    if (phase !== 'theater-load') return;
    showPhase('theater-loading-film');
    say('릴을 돌려 축에 맞춰요.');
    if (!await animate(reduced.matches?0:960,(t) => stage.filmLoad(t))) return;
    playSound('Ready');
    filmMounted = true;
    save();
    showTheater();
  }

  async function takeSeat() {
    if (phase !== 'theater-ready') return;
    showPhase('theater-seating');
    say('객석으로 이동해요.');
    if (!await animate(reduced.matches?0:830,(t) => stage.seatView(t))) return;
    if (!video.getAttribute('src')) video.src=defaultMovie();
    showPhase('theater-viewing');
    if (video.readyState>=2 && video.currentTime>.1) stage.screening(video);
    else if (video.poster) stage.screeningPoster(video.poster);
    showScreening();
    ui['task-main'].focus({preventScroll:true});
  }

  function showScreening(detail='') {
    if (phase !== 'theater-viewing') return;
    let label = '일시정지';
    if (video.paused) {
      if (video.ended) label = '다시 상영';
      else label = video.currentTime > .1 ? '이어서 재생' : '일루지오 재생';
    }
    say(detail || (movieURL ? '선택한 영상' : '일루지오 · 2D 본편 90초'),
      video.getAttribute('src') ? [label,toggleFilm] : ['영상 파일 선택',() => movieFile.click()],
      ['영사대로 돌아가기',leaveSeat]);
  }

  let filmStarting = false;   // 영상을 불러오는 동안 한 번 더 눌러도 재생이 끊기지 않게 막는다
  async function toggleFilm() {
    if (phase !== 'theater-viewing' || filmStarting) return;
    if (!video.paused) {
      video.pause();
      showScreening();
      return;
    }
    filmStarting = true;
    try {
      await video.play();
      filmStarting = false;
      if (phase !== 'theater-viewing') { video.pause(); return; }
      stage.screening(video);
      showScreening();
    } catch (error) {
      filmStarting = false;
      if (phase !== 'theater-viewing') return;
      if (error && error.name === 'AbortError') { showScreening(); return; }   // 불러오다 멈춘 것뿐이면 파일 선택으로 넘기지 않는다
      if (video.getAttribute('src') === '/_myroom_illusio.mp4') {
        video.src=bundledMovie;
        await toggleFilm();
        return;
      }
      video.removeAttribute('src');
      video.load();
      showScreening('일루지오 MP4를 선택하면 상영할 수 있어요.');
    }
  }

  async function leaveSeat() {
    if (phase !== 'theater-viewing') return;
    video.pause();
    stage.screening(null);
    showPhase('theater-seating');
    say('영사대로 돌아가요.');
    if (await animate(reduced.matches?0:650,(t) => stage.seatView(1-t))) showTheater();
  }

  movieFile.addEventListener('change',() => {
    const selected = movieFile.files[0];
    if (!selected) return;
    if (movieURL) URL.revokeObjectURL(movieURL);
    movieURL = URL.createObjectURL(selected);
    video.src=movieURL;
    video.removeAttribute('poster');
    stage?.screening(null);
    showScreening();
  });
  video.addEventListener('ended',() => {
    if(phase==='theater-viewing') completeRouteStop('Illusio');
    stage?.redraw();
    showScreening('상영이 끝났어요.');
  });
  video.addEventListener('seeked',() => stage?.redraw());

  function replay() {
    if (phase !== 'result') return;
    completed = false;
    filmMounted = false;
    exhibitProgress={};
    dawn=false;
    routeStop=-1;
    if (video.readyState) video.currentTime=0;
    save();
    void wake(true);
  }
  function goCover() {
    ++run;
    video.pause();
    stage?.screening(null);
    activeExhibit=null;
    clearTimeout(noticeTimer);
    ui['wrong-place'].textContent = '';
    ui['title-motion'].style.removeProperty('opacity');
    showPhase('cover');
    ui.play.hidden = true;
    ui.cover.hidden = false;
    const start = coverNarrow.matches ? document.querySelector('.cover-touch-wake') : ui.wake;
    start.focus({preventScroll:true});
  }

  function tryScene(event) {
    if(phase==='result') {
      const id=stage.exhibitAt?.(event.clientX,event.clientY);
      if(id) void selectExhibit(id);
      return;
    }
    if(['exhibit-ready','exhibit-holding','exhibit-sorted'].includes(phase)) {
      const here=stage.exhibitPoint(markerStep()?.[2],phase!=='exhibit-ready');
      const rect=ui.viewport.getBoundingClientRect();
      if(here && Math.hypot(here.x-event.clientX+rect.left,here.y-event.clientY+rect.top)<62) void exhibitAction();
      return;
    }
    if (!['find','holding','theater','theater-load'].includes(phase)) return;
    const hit = stage.hit(event.clientX,event.clientY);
    if (phase === 'find' && hit === 'paper') return void pickup();
    if (phase === 'holding' && hit === 'tray') return void placeNote();
    if (phase === 'find' && hit === 'tray') return message('기획 메모를 먼저 집어 주세요.');
    if (phase === 'holding') return message('들고 있는 메모를 보라색 자료함에 놓아 주세요.');
    if (phase === 'theater' && hit === 'film') return void pickFilm();
    if (phase === 'theater' && hit === 'projector') return message('영사대 왼쪽에서 필름을 먼저 집어 주세요.');
    if (phase === 'theater-load' && hit === 'projector') return void mountFilm();
    if (phase === 'theater-load') message('영사기의 빈 축에 필름 릴을 끼워 주세요.');
  }

  const overview = {
    concept:{
      title:'방을 정리하면, 미래가 보입니다.',
      text:['제 작품은 흩어져 있었습니다. 어질러진 책상을 정리하듯 하나씩 제자리에 두면서 보여 주는 포트폴리오를 만들었습니다.','준희는 방 주인인 저를 닮은 캐릭터입니다. 물건을 정리할 때마다 그 물건에 얽힌 작품이 열립니다.','방과 준희는 Blender로 만든 3D이고, 웹에서는 three.js로 움직입니다. 전시 기간에도 계속 고쳐 가며 키웁니다.'],
    },
    worlds:{
      title:'작품의 세계',
      text:'준희와 첫 메모를 정리한 뒤 여섯 작품 자리와 네 감상 자리를 둘러봅니다.',
      names:Object.values(gallery.objects).map(entry=>entry.zone),
    },
  };
  function openInfo(type) {
    const content = overview[type];
    ui['info-heading'].textContent = content.title;
    const body = ui['info-content'];
    const paragraphs = [].concat(content.text).map(text => { const p = document.createElement('p'); p.textContent = text; return p; });
    body.replaceChildren(...paragraphs);
    if (content.steps) {
      const steps = document.createElement('ol');
      steps.className = 'info-steps';
      for (const text of content.steps) {
        const item = document.createElement('li');
        item.textContent = text;
        steps.append(item);
      }
      body.append(steps);
    }
    if (content.legend) {
      const heading = document.createElement('p');
      heading.className = 'info-subtitle'; heading.textContent = content.legendTitle;
      const list = document.createElement('ul');
      list.className = 'info-legend';
      for (const [where,what] of content.legend) {
        const item = document.createElement('li');
        const strong = document.createElement('strong'); strong.textContent = where;
        item.append(strong,' ' + what);
        list.append(item);
      }
      body.append(heading,list);
    }
    if (content.after) {
      const p = document.createElement('p');
      p.textContent = content.after;
      body.append(p);
    }
    if (content.names) {
      const list = document.createElement('ul');
      for (const name of content.names) {
        const item=document.createElement('li');
        item.textContent = name;
        list.append(item);
      }
      body.append(list);
    } else if (type === 'concept') {
      const link = document.createElement('a');
      link.href = window.RoomHosted?.planHref ?? window.RoomPack?.planHref ?? '../../01_Plan/나의방_기획서_30쪽.pdf';
      link.target = '_blank';
      link.rel = 'noopener';
      link.textContent = '30쪽 기획서 보기';
      body.append(link);
    }
    ui.info.showModal();
  }

  const coverNarrow=window.matchMedia('(max-width:640px) and (orientation:portrait)');
  for (const [name,action] of [
    ['wake',() => void wake()],
    ['concept',() => openInfo('concept')],
    ['worlds',() => openInfo('worlds')]
  ]) {
    const button=ui[name];
    const touch=document.querySelector('[data-cover-action="'+name+'"]');
    for(const control of [button,touch]) {
      control.disabled=false;
      control.addEventListener('click',action);
    }
    const posterFocus=() => {
      button.tabIndex=coverNarrow.matches ? -1 : 0;
      if(coverNarrow.matches) button.setAttribute('aria-hidden','true');
      else button.removeAttribute('aria-hidden');
    };
    coverNarrow.addEventListener('change',posterFocus);
    posterFocus();
  }
  // 표지에는 시작 동작이 하나뿐이라 그림 어디를 눌러도 시작된다(작은 '깨우기' 칸을 못 찾는 사람 대비)
  ui.cover.addEventListener('click',(event) => {
    if (phase!=='cover' || event.target.closest('button,a') || ui.wake.disabled) return;
    void wake();
  });
  const warmStage = () => {
    if(phase==='cover'&&!document.hidden) void prepare();
  };
  if(window.requestIdleCallback) window.requestIdleCallback(warmStage,{timeout:300});
  else window.setTimeout(warmStage,110);
  ui.skip.addEventListener('click',() => {
    if (phase === 'dawn') { fastForward = true; return; }
    if (!['waking','title'].includes(phase)) return;
    if (!muted) playSound('Lamp');
    firstTask();
  });
  ui.paper.addEventListener('click',pickup);
  ui.tray.addEventListener('click',placeNote);
  ui.film.addEventListener('click',pickFilm);
  ui.projector.addEventListener('click',mountFilm);
  ui['gallery-return'].addEventListener('click',returnFromExhibit);
  ui['exhibit-target'].addEventListener('click',exhibitAction);
  ui['gallery-dawn'].addEventListener('click',openDawn);
  ui['route-next'].addEventListener('click',openRouteStop);
  ui['work-view'].addEventListener('close',()=>ui['work-body'].replaceChildren());
  ui.back.addEventListener('click',goCover);
  ui['room-canvas'].addEventListener('click',tryScene);
  ui['options-open'].addEventListener('click',() => window.RoomOptions.open());
  ui['gallery-fold'].addEventListener('click',() => {
    const folded = ui.gallery.dataset.folded !== 'true';
    ui.gallery.dataset.folded = String(folded);
    ui['gallery-fold'].textContent = folded ? '펼치기' : '접기';
    ui['gallery-fold'].setAttribute('aria-expanded',String(!folded));
  });
  // 마우스를 올리면 누를 수 있는 곳에서 손가락 모양 커서와 이름표가 나온다(누르는 방이라는 걸 바로 알 수 있게)
  const hoverTag = ui['hover-tag'];
  let hoverFrame = 0, hoverEvent = null;
  function hoverLabel(x,y) {
    if (!stage || ui.play.hidden) return '';
    if (phase === 'result') {
      const entry = gallery.objects[stage.exhibitAt?.(x,y)];
      return entry ? (entry.label ?? entry.work) + ' · ' + entry.zone : '';
    }
    if (['exhibit-ready','exhibit-holding','exhibit-sorted'].includes(phase)) {
      const here = stage.exhibitPoint(markerStep()?.[2],phase!=='exhibit-ready');
      const rect = ui.viewport.getBoundingClientRect();
      return here && Math.hypot(here.x-x+rect.left,here.y-y+rect.top) < 62 ? ui['exhibit-target'].textContent.trim() : '';
    }
    const wanted = {find:'paper',holding:'tray',theater:'film','theater-load':'projector'}[phase];
    return wanted && stage.hit(x,y) === wanted ? ui[wanted].textContent.trim() : '';
  }
  ui['room-canvas'].addEventListener('pointermove',(event) => {
    if (event.pointerType !== 'mouse') return;
    hoverEvent = event;
    if (hoverFrame) return;
    hoverFrame = requestAnimationFrame(() => {
      hoverFrame = 0;
      const label = hoverLabel(hoverEvent.clientX,hoverEvent.clientY);
      ui['room-canvas'].style.cursor = label ? 'pointer' : '';
      hoverTag.hidden = !label;
      if (!label) return;
      const rect = ui.viewport.getBoundingClientRect();
      hoverTag.textContent = label;
      hoverTag.style.left = Math.max(8,Math.min(rect.width-hoverTag.offsetWidth-8,hoverEvent.clientX-rect.left+16)) + 'px';
      hoverTag.style.top = Math.max(8,hoverEvent.clientY-rect.top+20) + 'px';
    });
  });
  ui['room-canvas'].addEventListener('pointerleave',() => { hoverTag.hidden = true; ui['room-canvas'].style.cursor = ''; });
  // 키보드 방식: 방향키·WASD로 지금 보이는 단추를 고르고 Enter·Space로 정한다(화면 위 위치를 보고 가까운 쪽으로 옮긴다)
  const shown = (el) => !el.hidden && !el.disabled && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const navTargets = () => [...ui.play.querySelectorAll('#gallery-cards .zone-card,#route-next,#gallery-dawn,#gallery-fold,#task-main,#task-extra,#gallery-return,.scene-target')].filter(shown);
  const centerOf = (el) => { const r = el.getBoundingClientRect(); return {x:r.left+r.width/2,y:r.top+r.height/2}; };
  function moveSelection(dx,dy) {
    const list = navTargets();
    if (!list.length) return false;
    const current = list.includes(document.activeElement) ? document.activeElement : null;
    if (!current) {
      const first = phase === 'result' ? list.find((e) => e.classList.contains('zone-card')) : list.find((e) => e.id === 'task-main');
      (first ?? list[0]).focus({preventScroll:true});
      return true;
    }
    const from = centerOf(current);
    let best = null, bestScore = Infinity;
    for (const el of list) {
      if (el === current) continue;
      const c = centerOf(el), vx = c.x - from.x, vy = c.y - from.y;
      const along = dx ? vx * dx : vy * dy, across = dx ? Math.abs(vy) : Math.abs(vx);
      if (along <= 2 || across > along * 1.2 + 40) continue;   // 가고 싶은 방향의 비스듬한 범위 안에 있는 단추만 본다
      const score = along + across * 2;
      if (score < bestScore) { best = el; bestScore = score; }
    }
    best?.focus({preventScroll:true});
    return true;
  }
  // ── 준희 안내: 막힐 때 부르는 길잡이. 지금 할 일을 쉬운 말로 알려 주고 작품 목록·설정으로 바로 이어 준다 ──
  const guideCard = ui['guide-card'];
  const guideIsOpen = () => !guideCard.hidden;
  const mk = (tag,cls,text) => { const node = document.createElement(tag); if (cls) node.className = cls; if (text) node.textContent = text; return node; };
  const guideSays = mk('p','guide-says');
  guideSays.setAttribute('aria-live','polite');
  const guideButton = (text,onClick,cls = '') => { const b = mk('button',cls,text); b.type = 'button'; b.addEventListener('click',onClick); return b; };
  const guideMeter = mk('button','guide-meter');
  guideMeter.type = 'button';
  guideMeter.addEventListener('click',() => { toggleGuide(false); window.RoomProfile?.open('progress'); });
  const guideList = guideButton('작품 목록 보기',() => { toggleGuide(false); document.getElementById('portfolio-open')?.click(); });
  const guideAsk = mk('p','guide-ask','여기까지 봐 주셨네요. 느낀 점이나 불편했던 점을 남겨 주실래요? 막힌 곳을 알려 주시면 고칠게요.');
  const guideBook = guideButton('후기 남기기',() => { toggleGuide(false); window.RoomProfile?.open('book'); },'sub');
  const hasNews = () => !!window.RoomProfile && window.RoomProfile.unlocked() && !window.RoomProfile.prompted();   // 세 곳을 정리했고 아직 후기 안내를 안 본 때
  function refreshNews() { ui['guide-open'].classList.toggle('has-news',hasNews()); }
  function renderMeter() {   // 정리한 곳 n / 10 한 줄(방이 열린 뒤에만). 자세한 목록은 내 기록
    const progress = window.RoomProgress, done = progress.done(), total = progress.total();
    guideMeter.hidden = !completed;
    const bar = mk('em','gm-bar'), fill = mk('i'); fill.style.width = Math.round(done / total * 100) + '%'; bar.append(fill);
    guideMeter.replaceChildren(mk('strong','',window.RoomDay.label(daySlot())),mk('span','','정리한 곳 ' + done + ' / ' + total),bar);
    guideMeter.setAttribute('aria-label',window.RoomDay.label(daySlot()) + ', 정리한 곳 ' + done + ' / ' + total + ', 누르면 내 기록에서 자세히 봐요');
    guideBook.hidden = !(window.RoomProfile?.unlocked());
    guideAsk.hidden = !hasNews();
    guideBook.className = hasNews() ? '' : 'sub';
    guideList.className = hasNews() ? 'sub' : '';
  }
  function buildGuide() {
    const face = mk('img','guide-ava'); face.src = 'assets/Junhee_face_guide.jpg'; face.alt = ''; face.width = 120; face.height = 120;
    const who = mk('div','guide-who');
    who.append(mk('strong','','준희 안내'),mk('span','','이 방 주인의 분신이에요. 막히면 언제든 불러 주세요.'));
    const head = mk('div','guide-head'); head.append(face,who);
    const actions = mk('div','guide-actions');
    actions.append(
      guideList,
      guideBook,
      guideButton('조작 바꾸기',() => { toggleGuide(false); window.RoomOptions.open('control'); },'sub'),
      guideButton('닫기',() => toggleGuide(false),'sub'));
    guideCard.replaceChildren(head,guideSays,guideAsk,guideMeter,actions);
  }
  function hintLine() {
    const control = window.RoomOptions.get().control;
    const act = control === 'keyboard' ? '방향키로 고르고 Enter를 눌러요.' : control === 'touch' ? '손가락으로 눌러요.' : '마우스로 눌러요.';
    const entry = activeExhibit ? gallery.objects[activeExhibit] : null;
    const table = {
      find:'책상 위에 흩어진 기획 메모부터 정리해요. 파란 이름표 「기획 메모 집기」를 눌러 주세요.',
      holding:'들고 있는 메모를 책상 오른쪽 보라색 자료함에 넣어요. 「자료함에 넣기」를 눌러 주세요.',
      lighting:'자료함에 불이 들어오는 중이에요. 잠깐만 기다려 주세요.',
      result:dawn ? (sunNow() ? '아침이 왔어요. ' : '창문이 열려 있어요. ') + '왼쪽 목록에서 보고 싶은 자리를 골라 작품을 다시 볼 수 있어요.'
        : '왼쪽 「방 안의 자리」에서 보고 싶은 자리를 골라요. 어디서 시작할지 모르겠다면 「짧은 관람 시작」이 가장 쉬워요.',
      theater:'영사대 왼쪽의 필름 릴을 집어 영사기에 끼우면 일루지오를 볼 수 있어요.',
      'theater-load':'들고 있는 릴을 영사기의 빈 축에 끼워요. 「영사기에 장착」을 눌러 주세요.',
      'theater-ready':'필름이 끼워졌어요. 「객석에 앉기」를 눌러 일루지오를 봐요.',
      'theater-viewing':'아래 파란 버튼으로 재생과 멈춤을 해요.',
      'exhibit-ready':entry ? entry.label + ' 자리예요. 파란 이름표로 물건을 정리하면 작품이 열려요. 바로 보고 싶으면 「바로 관람」을 눌러요.' : '',
      'exhibit-holding':'들고 있는 물건을 제자리에 놓아요. 파란 이름표를 눌러 주세요.',
      'exhibit-sorted':'정리가 끝났어요. 「작품 열기」를 눌러 작품을 봐요.',
      dawn:'창가로 가서 창문을 여는 중이에요. 기다리기 어렵다면 오른쪽 아래 「창 열기 넘기기」를 눌러요.',
    };
    const asking = ['find','holding','result','exhibit-ready','exhibit-holding','exhibit-sorted','theater','theater-load','theater-ready'].includes(phase);
    const base = table[phase] ?? (/-(moving|entering|seating|pickup|loading-film)$/.test(phase) || phase === 'lifting' || phase === 'placing'
      ? '준희가 움직이는 중이에요. 잠깐만 기다려 주세요.' : '궁금한 게 있으면 위의 「작품 목록」에서 작품을 바로 찾을 수도 있어요.');
    return base + (asking ? ' ' + act : '');
  }
  function renderGuide() {
    if (!guideIsOpen()) return;
    if (!guideCard.firstChild) buildGuide();
    guideSays.textContent = hintLine();
    renderMeter();
    refreshNews();
  }
  function toggleGuide(force) {
    const open = force ?? guideCard.hidden;
    if (open === guideIsOpen()) return;
    guideCard.hidden = !open;
    ui['guide-open'].setAttribute('aria-expanded',String(open));
    if (open) { renderGuide(); guideCard.querySelector('button')?.focus({preventScroll:true}); }
    else if (guideCard.contains(document.activeElement)) ui['guide-open'].focus({preventScroll:true});
  }
  ui['guide-open'].addEventListener('click',() => toggleGuide());
  window.addEventListener('roomoptions',() => renderGuide());
  window.addEventListener('roomprofile',() => { refreshNews(); renderGuide(); });
  refreshNews();

  const is = (action,event) => window.RoomOptions.keyMatches(action,event);
  const DIRS = [['up',0,-1],['down',0,1],['left',-1,0],['right',1,0]];
  document.addEventListener('keydown',(event) => {
    if (document.querySelector('dialog[open]') || event.repeat) return;   // 창이 열려 있으면 그 창이 키를 맡는다
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const typing = event.target.closest('input,textarea,select');
    if (phase === 'cover' && event.key === 'Enter' && !event.target.closest('button,a')) {
      event.preventDefault();
      void wake();
    }
    const back = is('back',event);
    if (!ui.play.hidden && phase !== 'loading' && !typing && is('help',event)) {
      event.preventDefault();
      toggleGuide();
      return;
    }
    if (guideIsOpen() && back) { event.preventDefault(); toggleGuide(false); return; }
    if (phase === 'dawn' && (back || is('confirm',event))) { event.preventDefault(); fastForward = true; return; }
    if (back && phase === 'holding') {
      event.preventDefault();
      void cancelPickup();
    } else if (back && ['theater','theater-ready'].includes(phase)) {
      event.preventDefault();
      void returnFromTheater();
    } else if (back && phase === 'theater-load') {
      event.preventDefault();
      void putFilmBack();
    } else if (back && phase === 'theater-viewing') {
      event.preventDefault();
      void leaveSeat();
    } else if (back && ['exhibit-ready','exhibit-holding','exhibit-sorted'].includes(phase)) {
      event.preventDefault();
      void returnFromExhibit();
    } else if (back && !ui.play.hidden && phase !== 'loading') {
      event.preventDefault();   // 되돌아갈 곳이 없을 때 뒤로 키는 게임처럼 설정을 연다
      window.RoomOptions.open();
    }
    if (ui.play.hidden || window.RoomOptions.get().control !== 'keyboard' || typing) return;
    const dir = DIRS.find(([action]) => is(action,event));
    if (dir) {
      event.preventDefault();
      moveSelection(dir[1],dir[2]);
    } else if (is('confirm',event)) {
      const onButton = event.target.closest('button,a');
      if (onButton) {
        if (event.code !== 'Enter' && event.code !== 'Space') { event.preventDefault(); onButton.click(); }   // 키를 바꿨을 때도 선택한 단추가 눌린다
      } else {
        event.preventDefault();
        if (phase === 'result') moveSelection(0,1);   // 자리를 먼저 고른 뒤 확인 키로 정한다
        else ui.play.querySelector('#task-main')?.click();
      }
    }
  });
})();

