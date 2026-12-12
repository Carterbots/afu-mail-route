/* 无字身体语言：阿福不说话，用动作回应小镇。
   键盘：C 打开动作条并循环切换（坐下→抬爪→摇尾→轻吠），空格 / Enter 执行，1–4 直接做，Esc 或走动收起。
   触屏：点“姿”展开四个动作，点一个就做。
   附近的人、动物和地点会给出回应（数据在 data/story-body.js）。回应只是表现与收集：
   只记录 state.reactions（每条见过几次）和 counters.poses，不改旗标、物品、主线与结局，做什么都不会扣分。 */
G.body = (function () {
  const T = G.TILE, S = G.STORY, B = G.BODY;
  const POSE = Object.fromEntries(B.poses.map(p => [p.id, p]));
  const fx = [];
  let open = false, sel = 0, idle = 0, anim = null, busy = 0, told = false;
  const cheb = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const ready = () => !!(G.game && G.game.canAct());

  /* ---------- 选择与执行 ---------- */
  function choose() {
    if (open) sel = (sel + 1) % B.poses.length;
    else {
      open = true;
      if (!told) { told = true; G.ui.toast('身体语言：C 换动作，空格做，Esc 收起。', 2600); }
    }
    idle = 0;
    G.audio.play('select');
  }
  function exec(id) {
    const P = G.game.player;
    if (!POSE[id] || !ready() || P.moving || busy > 0) return false;
    open = false;
    anim = { id, t: 0, life: POSE[id].life };
    busy = 0.7;
    const st = G.state.s;
    st.counters.poses = (st.counters.poses || 0) + 1;
    G.audio.play(id === 'woof' ? 'woof' : 'blip');
    respond(id, P);
    return true;
  }

  /* ---------- 回应 ---------- */
  function nearest(here) {
    let best = null;
    for (const id in S.npcs) {
      const p = G.game.npcPos(id);
      if (!p) continue;
      const d = cheb(p, here);
      if (d <= 2 && (!best || d < best.d)) best = { id, p, d };
    }
    return best;
  }
  function respond(id, P) {
    const here = { x: P.tx, y: P.ty }, map = G.map.id, area = G.map.areaAt(P.tx, P.ty);
    const list = B.reactions.filter(r => r.pose === id && G.state.test(r.if));
    const who = nearest(here);
    let hit = who && list.find(r => r.npc === who.id), at = who && who.p;
    if (!hit) {
      const props = (G.map.def.props || []).filter(p => G.state.test(p.if) && cheb(p, here) <= 1);
      hit = list.find(r => r.prop && r.map === map && props.some(p => p.kind === r.prop));
      at = hit && props.find(p => p.kind === hit.prop);
    }
    if (!hit) {
      hit = list.find(r => r.area && r.map === map && r.area === area) || list.find(r => !r.npc && !r.prop && !r.area && r.map === map);
      at = here;
    }
    if (hit) {
      const seen = G.state.s.reactions, first = !seen[hit.id];
      seen[hit.id] = (seen[hit.id] || 0) + 1;
      bubble(at, B.moods[hit.mood]);
      G.ui.toast(hit.text + (first ? '（新的回应，已记入日志“无声的话”）' : ''), 4200);
      G.state.save(P);
    } else if (who) {
      bubble(who.p, who.id === 'cat' ? '？' : '♪');
      G.ui.toast(S.npcs[who.id].name + B.generic[id], 2600);
    }
  }
  function bubble(p, sym) { fx.push({ map: G.map.id, x: p.x * T + 8, y: p.y * T - 5, sym, t: 0, life: 1.8 }); }

  /* ---------- 更新与绘制 ---------- */
  function update(dt) {
    busy = Math.max(0, busy - dt);
    const P = G.game && G.game.player;
    if (anim && ((anim.t += dt) > anim.life || (P && P.moving))) anim = null;
    if (open && (!ready() || (P && P.moving) || G.$('#journal').open || (idle += dt) > 6)) open = false;
    for (let i = fx.length - 1; i >= 0; i--) if ((fx[i].t += dt) > fx[i].life) fx.splice(i, 1);
  }
  // 给狗精灵的姿态偏移：dx/dy 像素，sy 纵向缩放（坐下时矮一截）
  function pose() {
    if (!anim) return null;
    const k = anim.t / anim.life, t = anim.t;
    if (anim.id === 'sit') return { dx: 0, dy: 0, sy: k < 0.15 ? 1 - k / 0.15 * 0.2 : k > 0.85 ? 0.8 + (k - 0.85) / 0.15 * 0.2 : 0.8 };
    if (anim.id === 'paw') return { dx: 0, dy: Math.sin(t * 14) > 0 ? -1 : 0, sy: 1 };
    if (anim.id === 'wag') return { dx: Math.sin(t * 24) > 0 ? 1 : -1, dy: 0, sy: 1 };
    return { dx: 0, dy: k < 0.35 ? -2 : 0, sy: 1 };
  }
  function tag(ctx, text, cx, cy) {
    const w = Math.ceil(ctx.measureText(text).width) + 6, x = Math.round(cx - w / 2), y = Math.round(cy);
    ctx.fillStyle = '#2b2118'; ctx.fillRect(x - 1, y - 9, w + 2, 12);
    ctx.fillStyle = 'rgba(246,236,217,.96)'; ctx.fillRect(x, y - 8, w, 10);
    ctx.fillStyle = '#2b2118'; ctx.fillText(text, Math.round(cx), y);
  }
  function paw(ctx, x, y) {
    for (const [c, d] of [['#2b2118', 1], ['#f6ecd9', 0]]) {
      ctx.fillStyle = c;
      ctx.fillRect(x - 1, y + d, 3, 2); ctx.fillRect(x - 2, y - 2 + d, 1, 1); ctx.fillRect(x, y - 3 + d, 1, 1); ctx.fillRect(x + 2, y - 2 + d, 1, 1);
    }
  }
  function drawPose(ctx, x, y, dir) {
    const { id, t } = anim;
    if (id === 'sit' && t > 0.25) tag(ctx, '…', x + 8, y - 1);
    if (id === 'paw') {
      const [ox, oy] = { up: [8, -3], down: [8, 17], left: [-3, 10], right: [19, 10] }[dir] || [8, 17];
      paw(ctx, x + ox, y + oy - (Math.sin(t * 14) > 0 ? 1 : 0));
    }
    if (id === 'wag') {
      const [ox, oy] = { up: [8, 13], down: [8, 2], left: [15, 7], right: [1, 7] }[dir] || [8, 2], s = Math.sin(t * 24) > 0 ? 1 : 0;
      for (const side of [-1, 1]) {
        const lx = x + ox + side * (3 + s), ly = y + oy - 2;
        ctx.fillStyle = '#2b2118'; ctx.fillRect(lx, ly + 1, 1, 3);
        ctx.fillStyle = '#f6ecd9'; ctx.fillRect(lx, ly, 1, 3);
      }
    }
    if (id === 'woof') tag(ctx, '汪～', x + 8 + (dir === 'left' ? -7 : dir === 'right' ? 7 : 0), y - 2 - Math.min(1, t / 0.25) * 3);
  }
  function strip(ctx, cx, y) {
    const names = B.poses.map((p, i) => (i + 1) + p.name), ws = names.map(n => Math.ceil(ctx.measureText(n).width) + 4);
    const total = ws.reduce((a, b) => a + b, 0) + (ws.length - 1) * 2;
    let x = Math.round(cx - total / 2);
    ctx.fillStyle = '#2b2118'; ctx.fillRect(x - 2, y - 9, total + 4, 12);
    names.forEach((n, i) => {
      ctx.fillStyle = i === sel ? '#f2c14e' : 'rgba(246,236,217,.92)'; ctx.fillRect(x, y - 8, ws[i], 10);
      ctx.fillStyle = '#2b2118'; ctx.fillText(n, x + ws[i] / 2, y);
      x += ws[i] + 2;
    });
  }
  function draw(ctx) {
    if (!G.game) return;
    const P = G.game.player, x = Math.round(P.x), y = Math.round(P.y);
    ctx.save();
    ctx.font = '7px ' + getComputedStyle(document.body).fontFamily;
    ctx.textAlign = 'center';
    if (anim) drawPose(ctx, x, y, P.dir);
    for (const f of fx) {
      if (f.map !== G.map.id) continue;
      ctx.globalAlpha = Math.max(0, Math.min(1, (f.life - f.t) / 0.5));
      tag(ctx, f.sym, f.x, f.y - Math.min(4, f.t * 6));
    }
    ctx.globalAlpha = 1;
    if (open) strip(ctx, x + 8, y >= 20 ? y - 6 : y + 28);
    ctx.restore();
  }

  /* ---------- 日志“无声的话” ---------- */
  function where(r) {
    if (r.npc) return S.npcs[r.npc].name;
    const m = G.MAPS[r.map];
    if (r.prop) return m.name + ' · ' + B.props[r.prop];
    return r.area ? m.name + ' · ' + r.area : m.name;
  }
  function log() {
    const panel = G.$('#journal'), body = G.$('#journal-body'), st = G.state.s, seen = st.reactions;
    G.input.clear(); open = false;
    const got = B.reactions.filter(r => seen[r.id]).length;
    G.$('#journal-title').textContent = '无声的话';
    body.innerHTML = '<button data-action="journal">返回日志</button>' +
      '<p>已见回应 ' + got + '/' + B.reactions.length + ' · 做过动作 ' + (st.counters.poses || 0) + ' 次。走到人、动物或地方旁边，按 C 换动作、空格做；触屏点“姿”。回应只是陪伴，不影响信件和结局。</p>' +
      B.reactions.map(r => seen[r.id]
        ? '<section><b>' + B.moods[r.mood] + ' ' + G.esc(where(r)) + ' · ' + POSE[r.pose].name + '</b> ×' + seen[r.id] + '<p>' + G.esc(r.text) + '</p></section>'
        : '<section class="locked"><b>？ ' + G.esc(where(r)) + '</b><p>还没见过这种回应。</p></section>').join('');
    if (!panel.open) panel.showModal();
    body.scrollTop = 0;
  }

  /* ---------- 输入 ---------- */
  G.input.on((a, extra) => {
    if (!ready()) return false;
    if (a === 'pose') { choose(); return true; }
    if (!open) return false;
    if (a === 'act') { exec(B.poses[sel].id); return true; }
    if (a === 'num') { if (extra >= 1 && extra <= B.poses.length) { sel = extra - 1; exec(B.poses[sel].id); } return true; }
    if (a === 'back') { open = false; return true; }
    open = false;   // 走动、汪、开邮包、日志、嗅闻等其他操作：收起动作条，照常处理
    return false;
  }, 50);   // 高于 journal(45)，动作条打开时 J/H/N 也先收起它；低于 mini(60)

  // 触屏：折叠的“姿”按钮，展开四个动作
  (function bindTouch() {
    const btn = G.$('#t-pose'), bar = G.$('#pose-bar');
    if (!btn || !bar) return;
    const show = on => { bar.classList.toggle('hidden', !on); btn.classList.toggle('on', on); btn.setAttribute('aria-expanded', String(on)); };
    btn.addEventListener('pointerdown', e => { e.preventDefault(); G.audio.init(); show(bar.classList.contains('hidden')); });
    bar.querySelectorAll('[data-pose]').forEach(b => b.addEventListener('pointerdown', e => { e.preventDefault(); G.audio.init(); show(false); exec(b.dataset.pose); }));
  })();

  return { update, draw, pose, log, exec, get open() { return open; } };
})();
