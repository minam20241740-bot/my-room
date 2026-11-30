'use strict';
/* 나의 기록: 사용자 번호(UID)·이름·진행도·방명록.
   서버(RoomNet)가 연결돼 있으면 방명록을 서버에 두고 UID를 순서대로 받는다. 없으면 이 브라우저 안에만 저장한다.
   진행도 초기화는 방 진행과 UID만 새로 하고, 방명록과 이름은 그대로 둔다. */
(() => {
  const PROFILE = 'MyRoom.Profile.1', BOOK = 'MyRoom.Guestbook.1', PROGRESS = 'MyRoom.FirstSort.1';
  /* 작품 안 게임의 저장 칸. 초기화할 때 「게임 저장도 함께」를 고른 경우에만 지운다 */
  const GAME_KEYS = ['detour.web.session-v2', 'archiveA.save.v1', 'archiveB.save.v1', 'archiveC.save.v1', 'mellu-voyage-save-v1', 'MyRoom.Forest.V1', 'Portfolio.CampusMarket.V1'];
  const UNLOCK_AT = 3;          // 작품을 이만큼 정리하면 후기를 쓸 수 있다
  const COUNT_KO = ['', '한', '두', '세', '네', '다섯'][UNLOCK_AT] ?? String(UNLOCK_AT);
  const NAME_MAX = 12, TEXT_MAX = 200, BOOK_MAX = 60;
  const NS = 'http://www.w3.org/2000/svg';
  const KINDS = [['review', '후기', '보고 느낀 점을 남겨요.'], ['patch', '불편한 점', '막힌 곳이나 고쳤으면 하는 점이에요.'], ['hello', '인사', '다녀간 흔적을 남겨요.']];

  const read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; } };
  const clean = (text, max) => String(text ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
  const newUid = () => '8000' + String(1000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 9000));   // 서버가 없을 때의 임시 번호. 서버가 있으면 8000 0001부터 순서대로 받는다
  const fmt = (uid) => uid.slice(0, 4) + ' ' + uid.slice(4);

  let profile = read(PROFILE);
  if (!profile || !/^80\d{6}$/.test(profile.uid || '')) { profile = { v: 1, uid: newUid(), srv: false, name: clean(profile?.name, NAME_MAX), since: Date.now(), prompted: false, resets: profile?.resets || 0 }; write(PROFILE, profile); }
  let book = read(BOOK);
  if (!book || !Array.isArray(book.entries)) book = { v: 1, entries: [] };
  const saveProfile = () => write(PROFILE, profile);
  const saveBook = () => write(BOOK, book);
  const emit = () => { paint(); window.dispatchEvent(new CustomEvent('roomprofile')); };
  const paint = () => { for (const node of document.querySelectorAll('[data-uid]')) node.textContent = fmt(profile.uid); };

  /* ── 서버: 방명록 공유와 순번 UID ── */
  const net = () => (window.RoomNet && window.RoomNet.on ? window.RoomNet : null);
  const MINE = 'MyRoom.GuestbookMine.1';   // 내가 남긴 서버 글의 지우기 열쇠(이 기기에만)
  let mine = read(MINE); if (!mine || typeof mine !== 'object') mine = {};
  let remote = null, remoteState = 'idle';
  async function serverUid() { const uid = await net().issueUid(); if (!/^80\d{6}$/.test(String(uid))) throw new Error('uid'); return String(uid); }
  function claimUid() {   // 서버가 있고 아직 서버에서 받은 번호가 아니면 한 번 받아 온다
    if (!net() || profile.srv === true) return;
    serverUid().then((uid) => { profile.uid = uid; profile.srv = true; saveProfile(); emit(); }).catch(() => {});
  }
  async function loadRemote() {
    if (!net()) return;
    remoteState = 'loading';
    try { remote = (await net().list(100)).map((r) => ({ id: 's' + r.id, uid: r.uid, name: r.name, kind: r.kind, text: r.body, at: Date.parse(r.created_at) || Date.now(), ver: r.ver })); remoteState = 'ok'; }
    catch { remoteState = 'fail'; }
    if (dialog?.open && current === 'book') show('book');
  }

  /* ── 작은 도구들 ── */
  const h = (tag, attrs = {}, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v == null || v === false) continue;
      if (k === 'class') e.className = v; else if (k === 'text') e.textContent = v;
      else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else e.setAttribute(k, v === true ? '' : String(v));
    }
    e.append(...kids.flat().filter((x) => x != null && x !== false));
    return e;
  };
  const dateText = (at) => { const d = new Date(at); return (d.getMonth() + 1) + '.' + d.getDate(); };
  const progress = () => window.RoomProgress ?? { items: () => [], done: () => 0, total: () => 0, dawn: () => false, started: () => false };
  const unlocked = () => progress().done() >= UNLOCK_AT;

  /* ── 내 기록 창 ── */
  let dialog, pane, tabsNav, current = 'progress', opener = null;
  const TABS = [['progress', '진행도'], ['book', '방명록']];
  function build() {
    dialog = h('dialog', { id: 'records', class: 'opt rec', 'aria-labelledby': 'rec-title' });
    tabsNav = h('nav', { class: 'opt-tabs', role: 'tablist', 'aria-label': '내 기록 분류' },
      TABS.map(([id, label]) => h('button', { class: 'opt-tab', type: 'button', role: 'tab', id: 'rec-tab-' + id, 'data-tab': id, onclick: () => show(id) }, h('span', { text: label }))));
    pane = h('section', { class: 'opt-pane', role: 'tabpanel', tabindex: '-1' });
    dialog.append(h('div', { class: 'opt-frame' },
      h('header', { class: 'opt-top' },
        h('h2', { id: 'rec-title' }, h('span', { class: 'opt-title-main', text: '내 기록' }), h('small', { class: 'rec-id' }, 'UID ', h('span', { 'data-uid': '' }))),
        h('button', { class: 'opt-close', type: 'button', text: '닫기', onclick: () => api.close() })),
      tabsNav, pane,
      h('footer', { class: 'opt-foot' }, h('span', { class: 'opt-saved', text: net() ? '진행도는 이 기기에, 방명록은 서버에 저장돼요' : '이 기기에만 저장돼요' }))));
    dialog.addEventListener('click', (e) => { if (e.target === dialog) api.close(); });
    dialog.addEventListener('close', () => { document.body.dataset.records = 'closed'; if (opener?.isConnected) opener.focus({ preventScroll: true }); opener = null; });
    document.body.append(dialog);
  }
  function show(id) {
    current = TABS.some(([t]) => t === id) ? id : 'progress';
    tabsNav.querySelectorAll('.opt-tab').forEach((b) => { const on = b.dataset.tab === current; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; });
    pane.setAttribute('aria-labelledby', 'rec-tab-' + current);
    pane.replaceChildren(current === 'progress' ? progressPane() : bookPane());
    pane.scrollTop = 0;
    paint();
  }

  function progressPane() {
    const items = progress().items(), done = items.filter((x) => x.on).length;
    const list = h('ul', { class: 'rec-list' }, items.map((x) => h('li', { class: x.on ? 'on' : '', 'aria-label': x.label + (x.on ? ' 정리함' : ' 아직') },
      h('i', { 'aria-hidden': 'true' }), h('span', { text: x.label }))));
    const mainDone = items.filter((x) => x.main && x.on).length, mainTotal = items.filter((x) => x.main).length;
    const slot = window.RoomDay?.info(done, items.length);
    const view = window.RoomDay ? h('figure', { class: 'rec-view' }, h('canvas', { class: 'rec-window', width: 480, height: 270, 'aria-hidden': 'true' }), h('figcaption', { text: window.RoomDay.label(slot) })) : null;
    if (view) window.RoomDay.draw(view.querySelector('canvas'), slot.sun);
    return h('div', { class: 'rec-body' }, h('div', { class: 'rec-top' }, view,
      h('div', { class: 'rec-meter' }, h('strong', { text: '정리한 곳' }), h('span', { text: done + ' / ' + items.length }),
        h('div', { class: 'rec-bar', role: 'progressbar', 'aria-valuemin': '0', 'aria-valuemax': String(items.length), 'aria-valuenow': String(done) }, h('i', { style: 'width:' + (items.length ? Math.round(done / items.length * 100) : 0) + '%' })))),
      list,
      h('p', { class: 'rec-note', text: progress().dawn() ? '창문을 열어 아침을 맞았어요.' : '앞의 여섯 곳(' + mainDone + ' / ' + mainTotal + ')을 모두 정리하면 창문을 열 수 있어요.' }),
      progress().dawn() && window.RoomEnding ? h('button', { class: 'opt-btn rec-ending', type: 'button', text: '엔딩 보기', onclick: () => { api.close(); setTimeout(() => window.RoomEnding.open(), 80); } }) : null);
  }

  function bookPane() {
    const body = h('div', { class: 'rec-body' });
    const can = unlocked();
    if (can) body.append(form());
    else body.append(h('p', { class: 'rec-lock' }, h('strong', { text: '작품을 ' + COUNT_KO + ' 곳 정리하면 쓸 수 있어요.' }), h('span', { text: '지금 ' + progress().done() + ' / ' + UNLOCK_AT })));
    const shared = !!net();
    if (shared && remoteState === 'idle') loadRemote();
    const posts = shared ? (remote ?? []) : book.entries;
    body.append(h('h3', { class: 'rec-sub', text: (shared ? '모두의 글 ' : '남긴 글 ') + posts.length }));
    if (shared && remoteState !== 'ok' && !posts.length) body.append(h('p', { class: 'rec-note', text: remoteState === 'fail' ? '글을 불러오지 못했어요. 잠시 뒤에 다시 열어 주세요.' : '글을 불러오는 중이에요.' }));
    else if (!posts.length) body.append(h('p', { class: 'rec-note', text: '아직 남긴 글이 없어요.' }));
    else body.append(h('ul', { class: 'rec-posts' }, posts.map((e) => h('li', {},
      h('div', { class: 'rec-post-head' }, h('b', { class: 'rec-kind k-' + e.kind, text: (KINDS.find((k) => k[0] === e.kind) ?? KINDS[2])[1] }), h('span', { text: e.name || '손님' }), h('time', { text: dateText(e.at) }),
        !shared || mine[e.id] ? h('button', { class: 'rec-del', type: 'button', 'aria-label': '이 글 지우기', text: '지우기', onclick: async () => { await api.remove(e.id); show('book'); } }) : null),
      h('p', { text: e.text })))));
    body.append(h('p', { class: 'rec-note', text: shared ? '남긴 글은 이 방을 찾은 모든 사람에게 보여요. 진행도를 초기화해도 남아 있어요.' : '지금은 이 기기에만 저장돼요. 진행도를 초기화해도 남아 있어요.' }));
    return body;
  }

  function form() {
    let kind = KINDS[0][0];
    const status = h('p', { class: 'rec-status', 'aria-live': 'polite' });
    const kindBox = h('div', { class: 'rec-kinds', role: 'radiogroup', 'aria-label': '글 종류' }, KINDS.map(([id, label, hint]) =>
      h('button', { type: 'button', role: 'radio', 'aria-checked': String(id === kind), 'data-kind': id, title: hint, text: label, onclick: (ev) => {
        kind = id; for (const b of kindBox.children) b.setAttribute('aria-checked', String(b === ev.currentTarget));
        text.placeholder = hint; } })));
    const name = h('input', { class: 'rec-name', type: 'text', maxlength: String(NAME_MAX), placeholder: '이름 (비워 두면 손님)', 'aria-label': '이름', value: profile.name });
    const text = h('textarea', { class: 'rec-text', maxlength: String(TEXT_MAX), rows: '4', placeholder: KINDS[0][2], 'aria-label': '남길 글' });
    const count = h('span', { class: 'rec-count', text: '0 / ' + TEXT_MAX });
    text.addEventListener('input', () => { count.textContent = text.value.length + ' / ' + TEXT_MAX; });
    const send = h('button', { class: 'opt-btn', type: 'button', text: '남기기', onclick: async () => {
      if (send.disabled) return;
      send.disabled = true; if (net()) status.textContent = '남기는 중이에요…';
      const result = await api.add(kind, text.value, name.value);
      send.disabled = false;
      if (result === null) { status.textContent = '글을 먼저 적어 주세요.'; text.focus(); return; }
      if (result === false) { status.textContent = '지금은 남기지 못했어요. 잠시 뒤에 다시 해 주세요.'; return; }
      show('book');
      const s = pane.querySelector('.rec-status'); if (s) s.textContent = '남겼어요. 고마워요.';
    } });
    return h('form', { class: 'rec-form', onsubmit: (e) => e.preventDefault() },
      h('h3', { class: 'rec-sub', text: '글 남기기' }), kindBox, name, text,
      net() ? h('p', { class: 'rec-note', text: '남긴 글은 이 방을 찾은 모든 사람에게 보여요. 가족이나 연락처 같은 개인정보는 적지 마세요.' }) : null,
      h('div', { class: 'rec-send' }, count, send), status);
  }

  /* ── 공개 도구 ── */
  const api = {
    uid: () => profile.uid,
    uidText: () => 'UID ' + fmt(profile.uid),
    name: () => profile.name || '',
    setName(value) { profile.name = clean(value, NAME_MAX); saveProfile(); emit(); },
    unlockAt: UNLOCK_AT,
    unlocked,
    prompted: () => profile.prompted === true,
    markPrompted() { if (profile.prompted) return; profile.prompted = true; saveProfile(); emit(); },
    entries: () => (net() ? (remote ?? []) : book.entries).slice(),
    async add(kind, text, name) {
      const body = clean(text, TEXT_MAX);
      if (!body) return null;
      if (typeof name === 'string' && clean(name, NAME_MAX) !== profile.name) api.setName(name);
      if (net()) {
        const token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
        const kindOk = KINDS.some((k) => k[0] === kind) ? kind : 'review';
        try {
          const id = await net().add({ uid: profile.uid, name: clean(name, NAME_MAX), kind: kindOk, body, ver: window.RoomVersion?.full ?? '', token });
          mine['s' + id] = token; write(MINE, mine); remoteState = 'idle'; emit();
          return { id: 's' + id, uid: profile.uid, kind: kindOk, text: body };
        } catch { return false; }
      }
      const entry = { id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6), uid: profile.uid, name: clean(name, NAME_MAX), kind: KINDS.some((k) => k[0] === kind) ? kind : 'review', text: body, at: Date.now(), ver: window.RoomVersion?.full ?? '' };
      book.entries = [entry, ...book.entries].slice(0, BOOK_MAX);
      saveBook(); emit();
      return entry;
    },
    async remove(id) {
      if (net() && String(id).startsWith('s')) {
        try { await net().remove(Number(String(id).slice(1)), mine[id]); delete mine[id]; write(MINE, mine); remote = (remote ?? []).filter((e) => e.id !== id); } catch { /* 지우지 못하면 그대로 둔다 */ }
        emit(); return;
      }
      book.entries = book.entries.filter((e) => e.id !== id); saveBook(); emit();
    },
    /* 진행도 초기화: 방 진행과 UID만 새로 한다. 방명록·이름·설정은 그대로 둔다 */
    async resetProgress({ games = false } = {}) {
      try { localStorage.removeItem(PROGRESS); localStorage.removeItem(window.RoomDay?.KEY ?? 'MyRoom.DaySeen.1'); } catch {}
      if (games) for (const key of GAME_KEYS) { try { localStorage.removeItem(key); } catch {} }
      profile.uid = newUid(); profile.srv = false; profile.since = Date.now(); profile.prompted = false; profile.resets = (profile.resets || 0) + 1;
      if (net()) { try { profile.uid = await Promise.race([serverUid(), new Promise((_, no) => setTimeout(no, 3500))]); profile.srv = true; } catch { /* 서버가 안 되면 임시 번호로 */ } }
      saveProfile();
      location.reload();
    },
    open(tab = 'progress') {
      if (!dialog) build();
      if (!dialog.open) { opener = document.activeElement; document.body.dataset.records = 'open'; dialog.showModal(); }
      if (tab === 'book') remoteState = 'idle';
      show(tab);
      if (tab === 'book') api.markPrompted();
      tabsNav.querySelector('[aria-selected="true"]').focus({ preventScroll: true });
    },
    close() { if (dialog?.open) dialog.close(); },
    isOpen: () => !!dialog?.open,
  };
  window.RoomProfile = api;
  paint();
  claimUid();
  document.addEventListener('DOMContentLoaded', paint);
  document.addEventListener('click', (event) => {   // 표지 아래 가장자리의 UID 글자
    if (!event.target.closest('[data-meta="uid"]')) return;
    event.preventDefault(); event.stopImmediatePropagation(); api.open('progress');
  }, true);
})();
