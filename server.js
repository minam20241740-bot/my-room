'use strict';
/* 방명록·UID 서버 연결(Supabase REST 함수). 주소와 키가 없으면 on=false로 두고 아무것도 보내지 않는다.
   서버에는 UID·이름·글·글 종류·버전만 보낸다. 진행도와 게임 저장은 보내지 않는다. */
(() => {
  const cfg = window.RoomServer || {};
  const base = String(cfg.url || '').replace(/\/+$/, '');
  const key = String(cfg.key || '');
  const on = (/^https:\/\//.test(base) || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) && key.length > 20;   // 시험할 때만 내 컴퓨터 주소를 허용
  const call = async (fn, body) => {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 8000);
    try {
      const headers = { 'Content-Type': 'application/json', apikey: key };
      if (key.startsWith('eyJ')) headers.Authorization = 'Bearer ' + key;   // 예전 방식 키(JWT)일 때만
      const res = await fetch(base + '/rest/v1/rpc/' + fn, { method: 'POST', headers, body: JSON.stringify(body || {}), signal: ctl.signal });
      if (!res.ok) throw new Error('server ' + res.status);
      return await res.json();
    } finally { clearTimeout(timer); }
  };
  window.RoomNet = Object.freeze({
    on,
    issueUid: () => call('issue_uid'),
    list: (count = 100) => call('book_list', { lim: count }),
    add: (entry) => call('book_add', { p_uid: entry.uid, p_name: entry.name, p_kind: entry.kind, p_body: entry.body, p_ver: entry.ver, p_token: entry.token }),
    remove: (id, token) => call('book_remove', { p_id: id, p_token: token }),
  });
})();
