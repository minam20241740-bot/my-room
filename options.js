'use strict';
/* 설정: 게임 설정 메뉴처럼 분류(조작·소리·화면·안내)로 나눈 창과, 처음 방문 때 조작 방식을 고르는 화면.
   고른 값은 이 브라우저에 저장하고, room.js가 RoomOptions로 읽어 쓴다. */
(() => {
  const KEY = 'MyRoom.Options.1', OLD_SOUND = 'MyRoom.Sound.1';
  const NS = 'http://www.w3.org/2000/svg';
  const osReduce = matchMedia('(prefers-reduced-motion: reduce)');
  const coarse = matchMedia('(pointer:coarse)');
  const stageQuery = matchMedia('(min-width: 960px) and (min-height: 600px) and (min-aspect-ratio: 4/3)');

  const CONTROLS = ['mouse','keyboard','touch'];
  const defaults = () => ({v:1,control:coarse.matches ? 'touch' : 'mouse',hints:true,hoverTag:true,
    soundOn:true,master:100,sfx:100,film:100,fit:'stage',text:'normal',motion:'auto',welcomed:false});
  const pct = (n,fallback) => Number.isFinite(+n) ? Math.min(100,Math.max(0,Math.round(+n/5)*5)) : fallback;
  function sanitize(raw,base) {
    const out = {};
    if (CONTROLS.includes(raw.control)) out.control = raw.control;
    for (const k of ['hints','hoverTag','soundOn','welcomed']) if (typeof raw[k] === 'boolean') out[k] = raw[k];
    for (const k of ['master','sfx','film']) if (k in raw) out[k] = pct(raw[k],base[k]);
    if (['stage','fill'].includes(raw.fit)) out.fit = raw.fit;
    if (['normal','large'].includes(raw.text)) out.text = raw.text;
    if (['auto','reduce'].includes(raw.motion)) out.motion = raw.motion;
    return out;
  }
  let state = defaults();
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && raw.v === 1) Object.assign(state,sanitize(raw,state));
    else if (localStorage.getItem(OLD_SOUND) === 'muted') state.soundOn = false;
  } catch {}
  const listeners = new Set();
  const save = () => { try { localStorage.setItem(KEY,JSON.stringify(state)); } catch {} };

  /* ── 화면 규격: 1920×1080 기준 무대(16:9)로 맞추고, 좁은 화면은 창에 맞춘다 ── */
  function applyLayout() {
    const stageOn = state.fit === 'stage' && stageQuery.matches;
    const b = document.body;
    b.dataset.layout = stageOn ? 'stage' : 'fluid';
    document.documentElement.style.setProperty('--k',String(Math.min(innerWidth / 1920,innerHeight / 1080)));
  }
  function apply() {
    const b = document.body;
    b.dataset.control = state.control;
    b.dataset.hints = String(state.hints);
    b.dataset.hover = String(state.hoverTag);
    b.dataset.text = state.text;
    b.dataset.motion = reduceMotion() ? 'reduce' : 'full';
    applyLayout();
  }
  const reduceMotion = () => state.motion === 'reduce' || (state.motion === 'auto' && osReduce.matches);
  window.addEventListener('resize',applyLayout,{passive:true});
  stageQuery.addEventListener('change',applyLayout);
  osReduce.addEventListener('change',apply);

  function set(patch) {
    const changed = Object.keys(patch).filter((k) => state[k] !== patch[k]);
    Object.assign(state,sanitize(patch,state));
    save(); apply();
    listeners.forEach((fn) => fn(state,changed));
    window.dispatchEvent(new CustomEvent('roomoptions',{detail:{state,changed}}));
  }
  const level = (a,b) => state.soundOn ? (state.master / 100) * (state[b] / 100) : 0;

  /* ── 작은 도구들 ── */
  const h = (tag,attrs = {},...kids) => {
    const e = document.createElement(tag);
    for (const [k,v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v;
      else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2),v);
      else e.setAttribute(k,v === true ? '' : String(v));
    }
    e.append(...kids.flat().filter((x) => x != null && x !== false));
    return e;
  };
  const ICON = {
    gear:'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19.4 13.5l1.6 1.2-1.7 3-1.9-.7a7.3 7.3 0 0 1-1.7 1l-.3 2h-3.4l-.3-2a7.3 7.3 0 0 1-1.7-1l-1.9.7-1.7-3 1.6-1.2a7.4 7.4 0 0 1 0-2l-1.6-1.2 1.7-3 1.9.7a7.3 7.3 0 0 1 1.7-1l.3-2h3.4l.3 2a7.3 7.3 0 0 1 1.7 1l1.9-.7 1.7 3-1.6 1.2a7.4 7.4 0 0 1 0 2z',
    mouse:'M12 3a6 6 0 0 0-6 6v6a6 6 0 0 0 12 0V9a6 6 0 0 0-6-6zM12 3v7M6 10h12',
    keyboard:'M3 7h18v10H3zM6.5 10.5h.01M10 10.5h.01M13.5 10.5h.01M17 10.5h.01M7 14h10',
    touch:'M9 12V6a1.5 1.5 0 0 1 3 0v5M12 11a1.5 1.5 0 0 1 3 0v1a1.5 1.5 0 0 1 3 0v4a6 6 0 0 1-6 6h-.5A6 6 0 0 1 7 18.4L5.2 14.6a1.5 1.5 0 0 1 2.5-1.6L9 14.5',
    sound:'M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11',
    screen:'M3 5h18v11H3zM8 20h8M12 16v4',
    guide:'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.6 9.4a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1.9-1.1 1.8M12 17h.01',
    check:'M5 12.5l4.5 4.5L19 7.5',
  };
  const icon = (name) => {
    const s = document.createElementNS(NS,'svg'), p = document.createElementNS(NS,'path');
    s.setAttribute('viewBox','0 0 24 24'); s.setAttribute('class','ico'); s.setAttribute('aria-hidden','true');
    p.setAttribute('d',ICON[name]); s.append(p); return s;
  };
  const kbd = (text,cls = '') => h('kbd',{class:cls,text});
  let uid = 0;
  const nextId = (p) => p + (++uid);

  /* ── 한 줄 컨트롤: 고르기 카드 · 스위치 · 슬라이더 · 단추 ── */
  function choiceCards(name,items,current,onPick,extraClass = '',label = '') {
    const group = h('div',{class:'opt-choices ' + extraClass,role:'radiogroup','aria-label':label || null});
    for (const it of items) {
      const id = nextId('opt-c');
      const input = h('input',{type:'radio',name,value:it.value,id});
      input.checked = it.value === current;
      input.addEventListener('change',() => { if (input.checked) onPick(it.value); });
      const label = h('label',{for:id,class:'opt-card' + (it.icon ? '' : ' no-ico')},
        it.icon ? icon(it.icon) : null,
        h('span',{class:'opt-card-body'},
          h('strong',{text:it.title}),
          it.desc ? h('span',{class:'opt-card-desc',text:it.desc}) : null,
          it.keys ? h('span',{class:'opt-card-keys'},it.keys.map(([k,t]) => h('span',{class:'opt-pair'},kbd(k),t))) : null),
        it.badge ? h('em',{class:'opt-badge',text:it.badge}) : null);
      group.append(h('div',{class:'opt-choice'},input,label));
    }
    return group;
  }
  function switchControl(label,checked,onChange) {
    const input = h('input',{type:'checkbox',role:'switch','aria-label':label});
    input.checked = checked;
    const word = h('b',{class:'opt-state',text:checked ? '켜짐' : '꺼짐'});
    input.addEventListener('change',() => { word.textContent = input.checked ? '켜짐' : '꺼짐'; onChange(input.checked); });
    input.addEventListener('keydown',(e) => {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); const on = e.key === 'ArrowRight'; if (input.checked !== on) { input.checked = on; input.dispatchEvent(new Event('change')); } }
    });
    return h('label',{class:'opt-switch'},input,h('span',{class:'opt-track'},h('i')),word);
  }
  function slider(label,value,onInput) {
    const input = h('input',{type:'range',min:0,max:100,step:5,value,'aria-label':label});
    const out = h('output',{class:'opt-value',text:value + ''});
    const paint = () => { input.style.setProperty('--p',input.value + '%'); out.textContent = input.value; };
    input.addEventListener('input',() => { paint(); onInput(+input.value); });
    paint();
    return h('div',{class:'opt-slider'},input,out);
  }
  const row = (title,desc,control,cls = '') => h('div',{class:'opt-row ' + cls},
    title || desc ? h('div',{class:'opt-row-text'},title ? h('strong',{text:title}) : null,desc ? h('span',{text:desc}) : null) : null,
    h('div',{class:'opt-row-ctl'},control));

  const CONTROL_ITEMS = () => [
    {value:'mouse',icon:'mouse',title:'마우스',desc:'이름표와 자리를 눌러서 움직여요.',keys:[['클릭','확인'],['Esc','뒤로']]},
    {value:'keyboard',icon:'keyboard',title:'키보드',desc:'방향키나 WASD로 고르고 Enter로 정해요.',keys:[['↑↓←→','고르기'],['Enter','결정'],['Esc','뒤로']]},
    {value:'touch',icon:'touch',title:'터치',desc:'휴대폰·태블릿에서 손가락으로 눌러요.',keys:[['탭','확인'],['‹ 단추','뒤로']]},
  ].map((it) => ({...it,badge:it.value === (coarse.matches ? 'touch' : 'mouse') ? '이 기기 추천' : null}));

  const KEYMAP = {
    mouse:[['확인','왼쪽 클릭'],['뒤로','Esc 키 · 왼쪽 위 ‹ 단추'],['고르기','마우스를 올려요'],['설정 열기','설정 단추 · Esc 키']],
    keyboard:[['확인','Enter · Space'],['뒤로','Esc 키'],['고르기','방향키 · WASD'],['설정 열기','설정 단추 · Esc 키']],
    touch:[['확인','손가락으로 누르기'],['뒤로','왼쪽 위 ‹ 단추'],['고르기','손가락으로 누르기'],['설정 열기','설정 단추']],
  };
  function keyTable() {
    const body = h('dl',{class:'opt-keymap'});
    const fill = () => {
      body.replaceChildren(...KEYMAP[state.control].flatMap(([a,b]) => [h('dt',{text:a}),h('dd',{text:b})]));
    };
    fill(); body.refresh = fill;
    return body;
  }

  /* ── 분류별 내용 ── */
  const STEPS = [
    '책상 위 노란 이름표를 눌러 기획 메모를 집고, 보라색 자료함에 넣어요.',
    '방이 열리면 왼쪽 목록이나 방 안의 자리를 눌러요. 준희가 그 자리로 가요.',
    '물건을 제자리에 놓으면 그 자리의 작품이 열려요. "바로 관람"을 누르면 정리하지 않고 바로 볼 수 있어요.',
    '여섯 자리를 모두 정리하면 창문을 열어 마무리해요.',
  ];
  const LEGEND = [
    ['왼쪽 위','지금 해야 할 목표예요. 자리를 보는 동안에는 "방 전체 보기"도 여기에 있어요.'],
    ['오른쪽 위','작품 목록, 기획 의도, 소리, 설정, 표지 메뉴예요.'],
    ['아래 말풍선','준희가 하는 말과 눌러야 할 노란 버튼이에요.'],
    ['말풍선 위 칩','지금 쓰는 조작이에요. 마우스, 키보드, 손가락 중 무엇으로 누르는지 알려 줘요.'],
  ];
  const TABS = [
    {id:'control',label:'조작',icon:'mouse',title:'조작',lead:'이 방을 어떻게 움직일지 골라요. 언제든 바꿀 수 있어요.',build(pane) {
      const table = keyTable();
      pane.append(
        row('','',choiceCards('opt-control',CONTROL_ITEMS(),state.control,(v) => { set({control:v}); table.refresh(); },'','조작 방식'),'wide'),
        row('조작 안내 보이기','말풍선 위에 지금 쓸 조작을 알려 줘요.',switchControl('조작 안내 보이기',state.hints,(v) => set({hints:v}))),
        row('마우스 올림 이름표','마우스를 올리면 누를 수 있는 곳의 이름이 떠요.',switchControl('마우스 올림 이름표',state.hoverTag,(v) => set({hoverTag:v}))),
        row('현재 조작표','고른 방식의 키와 동작이에요. Esc는 되돌아갈 곳이 없으면 설정을 열어요.',table,'wide plain'));
    }},
    {id:'sound',label:'소리',icon:'sound',title:'소리',lead:'방 안의 효과음과 영상 소리를 나눠서 조절해요.',build(pane) {
      const sliders = [];
      const dim = () => sliders.forEach((s) => s.classList.toggle('opt-off',!state.soundOn));
      const mk = (title,desc,key) => { const r = row(title,desc,slider(title,state[key],(v) => set({[key]:v}))); sliders.push(r); return r; };
      pane.append(
        row('소리','켜면 효과음과 영상 소리가 나와요.',switchControl('소리',state.soundOn,(v) => { set({soundOn:v}); dim(); })),
        mk('전체 음량','모든 소리에 함께 걸려요.','master'),
        mk('효과음','램프, 종이, 완료 소리 같은 방 안의 소리예요.','sfx'),
        mk('영상 소리','일루지오 필름과 작품 영상의 소리예요.','film'),
        row('소리 들어 보기','지금 음량으로 효과음 하나를 들려줘요.',h('button',{class:'opt-btn',type:'button',text:'들어 보기',onclick:() => window.dispatchEvent(new CustomEvent('roomoptions:testsound'))})),
        h('p',{class:'opt-note',text:'작품 안에서 열리는 게임은 그 게임 안의 소리 설정을 따라요.'}));
      dim();
    }},
    {id:'display',label:'화면',icon:'screen',title:'화면',lead:'화면 비율과 글자 크기, 움직임을 정해요.',build(pane) {
      pane.append(
        row('화면 맞춤','',choiceCards('opt-fit',[
          {value:'stage',icon:'screen',title:'16:9 맞춤',desc:'1920×1080 기준으로 맞춰 보여요. 화면 비율이 다르면 위아래나 양옆이 비어요.'},
          {value:'fill',icon:'screen',title:'창에 맞춤',desc:'창 크기에 꽉 채워요. 구도가 조금 달라질 수 있어요.'},
        ],state.fit,(v) => set({fit:v})),'wide'),
        row('글자 크기','화면 안의 글자를 키워요.',choiceCards('opt-text',[{value:'normal',title:'보통'},{value:'large',title:'크게'}],state.text,(v) => set({text:v}),'compact')),
        row('움직임 줄이기','번쩍이는 연출과 흔들림을 줄여요.',choiceCards('opt-motion',[{value:'auto',title:'기기 설정 따르기'},{value:'reduce',title:'줄이기'}],state.motion,(v) => set({motion:v}),'compact')),
        h('p',{class:'opt-note',text:'휴대폰 세로 화면처럼 좁은 화면에서는 자동으로 창에 맞춰요.'}));
    }},
    {id:'guide',label:'안내',icon:'guide',title:'안내',lead:'이 방을 즐기는 순서와 화면 읽는 법이에요.',build(pane) {
      pane.append(
        row('진행 순서','',h('ol',{class:'opt-steps'},STEPS.map((t) => h('li',{text:t}))),'wide plain'),
        row('화면은 이렇게 읽어요','',h('ul',{class:'opt-legend'},LEGEND.map(([a,b]) => h('li',{},h('strong',{text:a}),h('span',{text:b})))),'wide plain'),
        row('처음 안내 다시 보기','조작 방식을 고르는 첫 화면을 다시 열어요.',h('button',{class:'opt-btn',type:'button',text:'다시 보기',onclick:() => { api.close(); setTimeout(() => api.welcome(true),60); }})),
        row('설정 처음 값으로','이 브라우저에 저장된 설정을 모두 되돌려요.',h('button',{class:'opt-btn warn',type:'button',text:'되돌리기',onclick:() => { const keep = state.welcomed; set({...defaults(),welcomed:keep}); api.open('guide'); }})),
        h('p',{class:'opt-note',text:'방을 정리한 기록은 그대로 남아요.'}));
    }},
  ];

  /* ── 설정 창 ── */
  let dialog, tabsNav, pane, current = 'control', opener = null;
  function buildOptions() {
    dialog = h('dialog',{id:'options',class:'opt','aria-labelledby':'opt-title'});
    tabsNav = h('nav',{class:'opt-tabs',role:'tablist','aria-orientation':'vertical','aria-label':'설정 분류'},
      TABS.map((t) => h('button',{class:'opt-tab',type:'button',role:'tab',id:'opt-tab-' + t.id,'data-tab':t.id,onclick:() => show(t.id)},
        icon(t.icon),h('span',{text:t.label}))));
    pane = h('section',{class:'opt-pane',role:'tabpanel',tabindex:'-1'});
    const keys = h('div',{class:'opt-keys','aria-hidden':'true'},
      h('span',{class:'opt-pair k-only'},kbd('↑↓'),'항목'),h('span',{class:'opt-pair k-only'},kbd('←→'),'값 바꾸기'),
      h('span',{class:'opt-pair k-only'},kbd('Q'),kbd('E'),'분류'),h('span',{class:'opt-pair k-only'},kbd('Esc'),'닫기'));
    const frame = h('div',{class:'opt-frame'},
      h('header',{class:'opt-top'},h('h2',{id:'opt-title'},h('span',{class:'opt-title-main',text:'설정'}),h('small',{text:'SETTINGS'})),
        h('button',{class:'opt-close',type:'button',text:'닫기',onclick:() => api.close()})),
      tabsNav,pane,h('footer',{class:'opt-foot'},keys,h('span',{class:'opt-saved',text:'바꾸면 바로 저장돼요'})));
    dialog.append(frame);
    dialog.addEventListener('keydown',onOptionsKey);
    dialog.addEventListener('click',(e) => { if (e.target === dialog) api.close(); });   // 바깥을 누르면 닫는다
    dialog.addEventListener('close',() => { document.body.dataset.options = 'closed'; if (opener?.isConnected) opener.focus({preventScroll:true}); opener = null; });
    document.body.append(dialog);
  }
  function show(id,focusRow = false) {
    const tab = TABS.find((t) => t.id === id) ?? TABS[0];
    current = tab.id;
    tabsNav.querySelectorAll('.opt-tab').forEach((b) => {
      const on = b.dataset.tab === tab.id;
      b.setAttribute('aria-selected',String(on)); b.tabIndex = on ? 0 : -1;
    });
    pane.setAttribute('aria-labelledby','opt-tab-' + tab.id);
    pane.replaceChildren(h('div',{class:'opt-pane-head'},h('h3',{text:tab.title}),h('p',{text:tab.lead})));
    const list = h('div',{class:'opt-rows'});
    tab.build(list);
    pane.append(list);
    pane.scrollTop = 0;
    if (focusRow) rowControls()[0]?.focus();
  }
  const rowControls = () => [...pane.querySelectorAll('.opt-row')].map((r) => r.querySelector('input[type=radio]:checked, input[type=range], input[type=checkbox], button')).filter(Boolean);
  function onOptionsKey(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key, ids = TABS.map((t) => t.id), at = ids.indexOf(current);
    if (k === 'q' || k === 'Q' || k === 'e' || k === 'E') {
      e.preventDefault(); show(ids[(at + (k.toLowerCase() === 'q' ? -1 : 1) + ids.length) % ids.length]);
      tabsNav.querySelector('[aria-selected="true"]').focus(); return;
    }
    const onTab = e.target.closest?.('.opt-tab');
    if (onTab && (k === 'ArrowUp' || k === 'ArrowDown')) {
      e.preventDefault(); show(ids[(at + (k === 'ArrowUp' ? -1 : 1) + ids.length) % ids.length]);
      tabsNav.querySelector('[aria-selected="true"]').focus(); return;
    }
    if (onTab && (k === 'ArrowRight' || k === 'Enter' || k === ' ')) { e.preventDefault(); rowControls()[0]?.focus(); return; }
    if (e.target.closest?.('.opt-pane') && (k === 'ArrowUp' || k === 'ArrowDown')) {
      const list = rowControls(), i = list.indexOf(e.target);
      if (i < 0) return;
      e.preventDefault();
      const next = list[i + (k === 'ArrowUp' ? -1 : 1)];
      if (next) { next.focus(); next.closest('.opt-row').scrollIntoView({block:'nearest'}); }
      else if (k === 'ArrowUp') tabsNav.querySelector('[aria-selected="true"]').focus();
      return;
    }
    if (e.target.closest?.('.opt-pane') && k === 'ArrowLeft' && e.target.type === 'button') { e.preventDefault(); tabsNav.querySelector('[aria-selected="true"]').focus(); }
  }

  /* ── 처음 방문 화면 ── */
  let welcomeDialog, welcomeDone = null;
  function buildWelcome() {
    welcomeDialog = h('dialog',{id:'welcome',class:'opt welcome','aria-labelledby':'welcome-title'});
    const choices = choiceCards('welcome-control',CONTROL_ITEMS(),state.control,(v) => { set({control:v}); keysNote.refresh(); },'welcome-cards');
    const keysNote = h('p',{class:'welcome-note'});
    keysNote.refresh = () => { keysNote.textContent = { mouse:'마우스로 노란 이름표와 방 안의 자리를 눌러요.',keyboard:'방향키로 고르고 Enter로 정해요. Esc는 뒤로 가요.',touch:'노란 이름표와 방 안의 자리를 손가락으로 눌러요.' }[state.control]; };
    keysNote.refresh();
    const soundRow = h('div',{class:'welcome-sound'},h('strong',{text:'소리'}),switchControl('소리',state.soundOn,(v) => set({soundOn:v})));
    const go = h('button',{class:'opt-go',type:'button',text:'이대로 시작',onclick:() => closeWelcome()});
    const frame = h('div',{class:'opt-frame'},
      h('header',{class:'opt-top'},h('h2',{id:'welcome-title'},h('span',{class:'opt-title-main',text:'시작하기 전에'}),h('small',{text:'BEFORE YOU START'}))),
      h('section',{class:'welcome-body'},h('p',{class:'welcome-lead',text:'어떻게 조작할지 골라 주세요.'}),choices,keysNote,soundRow),
      h('footer',{class:'welcome-foot'},h('span',{class:'opt-saved',text:'설정은 오른쪽 위 설정 단추에서 언제든 바꿀 수 있어요.'}),go,h('span',{class:'opt-pair k-only'},kbd('←→'),'고르기',kbd('Enter'),'시작')));
    welcomeDialog.append(frame);
    welcomeDialog.addEventListener('keydown',(e) => { if (e.key === 'Enter' && !e.target.closest('button')) { e.preventDefault(); closeWelcome(); } });
    welcomeDialog.addEventListener('cancel',(e) => { e.preventDefault(); closeWelcome(); });   // Esc는 지금 고른 값으로 시작
    document.body.append(welcomeDialog);
  }
  function closeWelcome() {
    if (!welcomeDialog?.open) return;
    welcomeDialog.close();
    set({welcomed:true});
    const done = welcomeDone; welcomeDone = null; done?.();
  }

  const api = {
    get: () => ({...state}),
    set,
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    reduceMotion,
    isStage: () => document.body.dataset.layout === 'stage',
    volume: (which) => which === 'film' ? level('master','film') : level('master','sfx'),
    open(tab = current) {
      if (!dialog) buildOptions();
      if (dialog.open) { show(tab); return; }
      if (welcomeDialog?.open) return;
      opener = document.activeElement;
      show(tab);
      document.body.dataset.options = 'open';
      dialog.showModal();
      tabsNav.querySelector('[aria-selected="true"]').focus({preventScroll:true});
    },
    close() { if (dialog?.open) dialog.close(); },
    isOpen: () => !!(dialog?.open || welcomeDialog?.open),
    welcome(force = false) {
      if (!force && state.welcomed) return Promise.resolve();
      if (!welcomeDialog) buildWelcome();
      else { welcomeDialog.replaceChildren(); welcomeDialog.remove(); welcomeDialog = null; buildWelcome(); }   // 최신 값으로 다시 그린다
      return new Promise((resolve) => {
        welcomeDone = resolve;
        welcomeDialog.showModal();
        (welcomeDialog.querySelector('input:checked') ?? welcomeDialog.querySelector('button')).focus({preventScroll:true});
      });
    },
  };
  window.RoomOptions = api;
  apply();
})();
