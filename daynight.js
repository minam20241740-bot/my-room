'use strict';
/* 낮과 밤: 정리한 곳 수에 맞춰 하루가 흘러간다. 연출과 기록일 뿐이라 작품은 언제든 열린다.
   창밖 도시 그림은 여기서 직접 그린다(3D 방의 창, 안내 카드, 내 기록, 날짜 알림이 같은 그림을 쓴다). */
(() => {
  const SEEN = 'MyRoom.DaySeen.1';
  const SLOTS = [
    {day:1,part:'밤',sun:0,line:'밤이에요. 창밖 불빛이 켜져 있어요.'},
    {day:2,part:'낮',sun:1,line:'날이 밝았어요. 2일차예요.'},
    {day:2,part:'밤',sun:0,line:'해가 졌어요. 창밖에 불이 하나둘 켜져요.'},
    {day:3,part:'낮',sun:1,line:'3일차 아침이에요. 거의 다 왔어요.'},
    {day:3,part:'밤',sun:0,line:'다시 밤이에요. 조금만 더 정리해요.'},
  ];
  const END = {day:3,part:'아침',sun:1,line:'모든 자리를 정리했어요. 아침이 왔어요.',end:true};
  const PER = 2;   // 두 곳을 정리할 때마다 시간이 한 칸 흐른다

  function info(done,total = 10) {
    if (total > 0 && done >= total) return {...END,index:SLOTS.length};
    const index = Math.min(SLOTS.length - 1,Math.floor(Math.max(0,done) / PER));
    return {...SLOTS[index],index};
  }
  const label = (slot) => slot.end ? '모두 정리 · 아침' : slot.day + '일차 · ' + slot.part;

  /* 창밖: 하늘, 해·달, 구름, 멀리 보이는 도시와 가운데 높은 탑. 같은 숫자로 늘 같은 그림이 나온다 */
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const mix = (a,b,t) => {
    const pa = [1,3,5].map((i) => parseInt(a.slice(i,i + 2),16)), pb = [1,3,5].map((i) => parseInt(b.slice(i,i + 2),16));
    return 'rgb(' + pa.map((v,i) => Math.round(v + (pb[i] - v) * t)).join(',') + ')';
  };
  function draw(canvas,sun = 0) {
    const ctx = canvas.getContext('2d'), w = canvas.width, h = canvas.height, r = rng(7);
    const g = ctx.createLinearGradient(0,0,0,h);
    g.addColorStop(0,mix('#0b1a4d','#4aa8f0',sun));
    g.addColorStop(.62,mix('#33498f','#a6dcff',sun));
    g.addColorStop(1,mix('#6677cc','#fff0d0',sun));
    ctx.fillStyle = g; ctx.fillRect(0,0,w,h);
    if (sun < .5) {   // 별
      ctx.fillStyle = 'rgba(255,255,255,' + (.85 - sun * 1.4) + ')';
      for (let i = 0; i < 46; i++) { const x = r() * w, y = r() * h * .55, s = r() < .15 ? 2 : 1; ctx.fillRect(x,y,s * w / 480 + 1,s * w / 480 + 1); }
    }
    const cx = w * .74, cy = h * (.2 + (1 - sun) * .02), rad = h * .07;   // 해 또는 달
    ctx.fillStyle = sun >= .5 ? '#fff4c2' : '#f2f5ff';
    ctx.beginPath(); ctx.arc(cx,cy,rad,0,7); ctx.fill();
    if (sun < .5) { ctx.fillStyle = mix('#0b1a4d','#4aa8f0',sun); ctx.beginPath(); ctx.arc(cx + rad * .42,cy - rad * .1,rad * .86,0,7); ctx.fill(); }
    ctx.fillStyle = sun >= .5 ? 'rgba(255,255,255,.9)' : 'rgba(120,140,210,.35)';   // 구름
    for (let i = 0; i < 4; i++) { const x = r() * w, y = h * (.14 + r() * .3), a = w * (.08 + r() * .08); ctx.beginPath(); ctx.ellipse(x,y,a,a * .24,0,0,7); ctx.ellipse(x + a * .5,y - a * .08,a * .6,a * .2,0,0,7); ctx.fill(); }
    const city = (base,tone,minH,maxH,lit) => {   // 도시 한 겹
      ctx.fillStyle = tone;
      let x = -w * .02;
      while (x < w) {
        const bw = w * (.04 + r() * .06), bh = h * (minH + r() * (maxH - minH));
        ctx.fillRect(x,base - bh,bw,bh + h);
        if (lit && sun < .5) {
          ctx.fillStyle = '#ffe9a0';
          for (let wy = base - bh + h * .02; wy < base - h * .02; wy += h * .035) for (let wx = x + bw * .15; wx < x + bw * .85; wx += bw * .28) if (r() < .55) ctx.fillRect(wx,wy,bw * .1,h * .016);
          ctx.fillStyle = tone;
        }
        x += bw * (.9 + r() * .15);
      }
    };
    city(h * .84,mix('#33498f','#9fb9e8',sun),.1,.22,false);
    city(h * .92,mix('#12286b','#6f86c9',sun),.08,.2,true);
    const tx = w * .36, tw = w * .035, th = h * .5;   // 도시 한가운데의 높은 탑과 고리
    ctx.fillStyle = mix('#0b1a4d','#5d73b8',sun);
    ctx.fillRect(tx,h * .9 - th,tw,th + h * .1);
    ctx.fillRect(tx - tw * .5,h * .9 - th * .3,tw * 2,th * .3 + h * .1);
    ctx.strokeStyle = sun >= .5 ? 'rgba(255,255,255,.85)' : 'rgba(255,233,160,.9)'; ctx.lineWidth = Math.max(2,w * .006);
    ctx.beginPath(); ctx.ellipse(tx + tw / 2,h * .9 - th * 1.06,tw * 2.6,tw * .9,0,0,7); ctx.stroke();
    ctx.fillStyle = mix('#0b1a4d','#3f5aa8',sun); ctx.fillRect(0,h * .96,w,h * .04);
    return canvas;
  }
  function make(w,h,sun) { const c = document.createElement('canvas'); c.width = w; c.height = h; return draw(c,sun); }

  const read = () => { try { const v = JSON.parse(localStorage.getItem(SEEN)); return Number.isInteger(v) ? v : null; } catch { return null; } };
  window.RoomDay = {
    SLOTS,info,label,draw,make,KEY:SEEN,
    seen:read,
    setSeen(i) { try { localStorage.setItem(SEEN,JSON.stringify(i)); } catch {} },
  };
})();
