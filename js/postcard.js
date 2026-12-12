/* 邮路明信片：把今天走过的路、送到的信、想起的往事画成一张明信片，可存成 PNG。
   只读存档里的记录，不改剧情状态。旧存档没有轨迹、或轨迹被截断时，按已送达 / 记忆 / 邮票补出一条路线。 */
G.postcard = (function () {
  const W = 480, H = 300, SCALE = 2, MAX_NODES = 12;
  const INK = '#2b2118', PAPER = '#f6ecd9', CARD = '#fffaf0', CLAY = '#c0603a', SEA = '#3d6f9e', GOLD = '#d9a53a', FADE = '#9b8a73';
  const FONT = '"PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", "Source Han Sans SC", sans-serif';
  const KEY = ['deliver', 'memory', 'stamp', 'final'];
  let panel = null, ready = false;

  const story = () => G.STORY;
  const list = value => Array.isArray(value) ? value : [];
  const mapName = id => (G.MAPS[id] && G.MAPS[id].name) || '栖湾镇';
  const npcName = id => (story().npcs[id] && story().npcs[id].name) || '收信人';
  const memTitle = id => (story().memories.find(m => m.id === id) || {}).title || '一段往事';
  const stampName = id => (G.STAMPS.find(x => x.id === id) || {}).name || '风物';
  const pad = n => String(n).padStart(2, '0');

  /* ---------- 路线数据 ---------- */
  function tag(kind, id) {
    if (kind === 'start') return '邮局 · 出发';
    if (kind === 'deliver') return npcName(id);
    if (kind === 'memory') return memTitle(id);
    if (kind === 'stamp') return stampName(id);
    if (kind === 'final') return '阿福 收';
    return mapName(id);
  }
  function sentence(kind, id) {
    if (kind === 'deliver') return '把信送到了' + npcName(id) + '手里';
    if (kind === 'memory') return '想起了「' + memTitle(id) + '」';
    if (kind === 'stamp') return '拾到邮票「' + stampName(id) + '」';
    if (kind === 'final') return '拆开了那封“阿福 收”';
    return '走进' + mapName(id);
  }
  // 轨迹之外已经完成的事（旧存档或被截断）按剧情顺序补在前面：
  // 开场的雨夜是第 1 段记忆，第 i 封信那条线的往事排在第 i+1 段，其余往事、邮票、拆信随后
  function stops(st) {
    const S = story(), trail = list(st.trail), mems = list(st.mems), delivered = list(st.delivered), flags = st.flags || {};
    const has = (kind, id) => trail.some(row => row[0] === kind && row[1] === id);
    const filled = [], used = new Set();
    const add = (kind, id, map) => { if (!has(kind, id)) filled.push([kind, id, G.MAPS[map] ? map : 'town', 0]); };
    const memory = m => { if (m && mems.includes(m.id) && !used.has(m.id)) { used.add(m.id); add('memory', m.id, 'town'); } };
    const npcMap = id => { const at = S.npcs[id] && S.npcs[id].at; return (at && at[0] && at[0].map) || 'town'; };
    memory(S.memories[0]);
    S.letters.filter(l => !l.special).forEach((l, i) => {
      if (delivered.includes(l.id)) add('deliver', l.id, npcMap(l.id));
      memory(S.memories[i + 1]);
    });
    S.memories.forEach(memory);
    G.STAMPS.forEach(x => { if (flags['st_' + x.id]) add('stamp', x.id, x.map); });
    if (flags.final_read) add('final', 'afu', 'town');
    return { list: [['start', 'post', 'post_in', 0]].concat(filled, trail), filled: filled.length, rebuilt: !trail.length };
  }
  // 同一张地图不重复画站；站太多时先省略最早的地图切换，再省略最早的关键节点
  function route(rows) {
    const nodes = [];
    rows.forEach(([kind, id, map]) => {
      const at = kind === 'map' ? id : map, prev = nodes[nodes.length - 1];
      if (kind === 'map' && prev && prev.map === at) return;
      nodes.push({ kind, id, map: at });
    });
    let skipped = 0;
    while (nodes.length > MAX_NODES) {
      const i = nodes.findIndex((n, k) => k > 0 && n.kind === 'map');
      nodes.splice(i > 0 ? i : 1, 1); skipped++;
    }
    return { nodes, skipped };
  }
  function layout(n) {
    const pts = [];
    for (let i = 0; i < n; i++) {
      const t = n > 1 ? i / (n - 1) : 0;
      pts.push({ x: 40 + t * 196, y: 236 - t * 140 + (n > 2 ? Math.sin(i * 1.9) * 18 : 0) });
    }
    return pts;
  }

  /* ---------- 画笔 ---------- */
  function dash(ctx, v) { if (ctx.setLineDash) ctx.setLineDash(v); }
  function dot(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
  function text(ctx, str, x, y, size, color, opt = {}) {
    ctx.font = (opt.bold ? 'bold ' : '') + size + 'px ' + FONT;
    ctx.fillStyle = color; ctx.textAlign = opt.align || 'left'; ctx.textBaseline = 'middle';
    if (opt.max) ctx.fillText(str, x, y, opt.max); else ctx.fillText(str, x, y);
  }
  function paw(ctx, x, y, r, color) {
    ctx.fillStyle = color;
    dot(ctx, x, y + r * 0.6, r);
    dot(ctx, x - r * 1.1, y - r * 0.5, r * 0.45);
    dot(ctx, x, y - r * 0.95, r * 0.45);
    dot(ctx, x + r * 1.1, y - r * 0.5, r * 0.45);
  }
  function envelope(ctx, x, y, on) {
    ctx.lineWidth = 1;
    if (on) { ctx.fillStyle = CLAY; ctx.fillRect(x, y - 3.5, 9, 7); }
    else { ctx.strokeStyle = FADE; ctx.strokeRect(x + 0.5, y - 3, 8, 6); }
    ctx.strokeStyle = on ? PAPER : FADE;
    ctx.beginPath(); ctx.moveTo(x + 1, y - 2.5); ctx.lineTo(x + 4.5, y + 0.5); ctx.lineTo(x + 8, y - 2.5); ctx.stroke();
  }
  function diamond(ctx, x, y, on) {
    ctx.beginPath(); ctx.moveTo(x + 4, y - 4.5); ctx.lineTo(x + 8, y); ctx.lineTo(x + 4, y + 4.5); ctx.lineTo(x, y); ctx.closePath();
    if (on) { ctx.fillStyle = GOLD; ctx.fill(); } else { ctx.strokeStyle = FADE; ctx.lineWidth = 1; ctx.stroke(); }
  }
  function square(ctx, x, y, on) {
    if (on) { ctx.fillStyle = SEA; ctx.fillRect(x, y - 3, 6, 6); }
    else { ctx.strokeStyle = FADE; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, y - 2.5, 5, 5); }
  }
  function marker(ctx, n, x, y) {
    if (n.kind === 'deliver') envelope(ctx, x - 4.5, y, true);
    else if (n.kind === 'memory') diamond(ctx, x - 4, y, true);
    else if (n.kind === 'stamp') square(ctx, x - 3, y, true);
    else if (n.kind === 'final') { ctx.fillStyle = CLAY; dot(ctx, x, y, 4); ctx.fillStyle = PAPER; dot(ctx, x, y, 1.6); }
    else if (n.kind === 'start') {
      ctx.fillStyle = SEA; ctx.beginPath(); ctx.moveTo(x - 6, y - 1); ctx.lineTo(x, y - 6); ctx.lineTo(x + 6, y - 1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = INK; ctx.fillRect(x - 4, y - 1, 8, 6); ctx.fillStyle = GOLD; ctx.fillRect(x - 1, y + 1, 2, 4);
    } else {
      ctx.fillStyle = PAPER; dot(ctx, x, y, 3);
      ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.stroke();
    }
  }
  // 航空信封式的斜纹边
  function border(ctx) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.rect(7, 7, W - 14, H - 14); ctx.clip('evenodd');
    ctx.globalAlpha = 0.85;
    const colors = [CLAY, PAPER, SEA, PAPER];
    for (let i = -H, k = 0; i < W + H; i += 9, k++) {
      ctx.fillStyle = colors[k % 4];
      ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + 9, 0); ctx.lineTo(i + 9 - H, H); ctx.lineTo(i - H, H); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    ctx.strokeStyle = 'rgba(43,33,24,.35)'; ctx.lineWidth = 1; ctx.strokeRect(10.5, 10.5, W - 21, H - 21);
  }
  // 邮票：锯齿边 + 像素灯塔
  function stampBox(ctx, x, y) {
    const w = 52, h = 62;
    ctx.fillStyle = CARD; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = PAPER;
    for (let i = 0; i <= w; i += 6) { dot(ctx, x + i, y, 2); dot(ctx, x + i, y + h, 2); }
    for (let j = 0; j <= h; j += 6) { dot(ctx, x, y + j, 2); dot(ctx, x + w, y + j, 2); }
    ctx.fillStyle = '#cfe0ea'; ctx.fillRect(x + 5, y + 5, w - 10, 34);
    ctx.fillStyle = SEA; ctx.fillRect(x + 5, y + 39, w - 10, 8);
    for (let k = 0; k < 5; k++) { ctx.fillStyle = k % 2 ? CARD : CLAY; ctx.fillRect(x + 22, y + 15 + k * 5, 8, 5); }
    ctx.fillStyle = INK; ctx.fillRect(x + 21, y + 11, 10, 4);
    ctx.fillStyle = GOLD; ctx.fillRect(x + 24, y + 8, 4, 3);
    ctx.fillStyle = 'rgba(242,193,78,.55)'; ctx.beginPath(); ctx.moveTo(x + 28, y + 9); ctx.lineTo(x + w - 6, y + 5); ctx.lineTo(x + w - 6, y + 14); ctx.closePath(); ctx.fill();
    text(ctx, '栖湾 · 八分', x + w / 2, y + 54, 8, INK, { align: 'center', max: w - 8 });
  }
  // 邮戳：双圈 + 日期 + 波浪销票线
  function postmark(ctx, cx, cy, date) {
    ctx.save();
    ctx.globalAlpha = 0.72; ctx.strokeStyle = CLAY; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(cx, cy, 27, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.stroke();
    for (let k = 0; k < 4; k++) {
      const yy = cy - 12 + k * 8;
      ctx.beginPath();
      for (let xx = cx - 80; xx <= cx - 30; xx += 2) { const yv = yy + Math.sin(xx / 5) * 2; if (xx === cx - 80) ctx.moveTo(xx, yv); else ctx.lineTo(xx, yv); }
      ctx.stroke();
    }
    text(ctx, '栖湾镇', cx, cy - 11, 7, CLAY, { align: 'center', bold: true });
    text(ctx, date, cx, cy + 1, 8, CLAY, { align: 'center', max: 38 });
    text(ctx, '邮 路', cx, cy + 12, 7, CLAY, { align: 'center' });
    ctx.restore();
  }
  function row(ctx, x, y, title, got, total, icon) {
    text(ctx, title, x, y, 10, INK, { bold: true });
    const step = total > 8 ? 9 : 13;
    for (let i = 0; i < total; i++) icon(ctx, x + 30 + i * step, y, i < got);
    text(ctx, got + '/' + total, x + 32 + total * step, y, 9, FADE);
  }

  /* ---------- 整张明信片（坐标按 480×300） ---------- */
  function draw(ctx, st, date) {
    const S = story(), info = stops(st), { nodes, skipped } = route(info.list), pts = layout(nodes.length);
    const day = date && typeof date.getFullYear === 'function' && !isNaN(date.getTime()) ? date : new Date();
    const dateDot = day.getFullYear() + '.' + pad(day.getMonth() + 1) + '.' + pad(day.getDate());
    const letters = S.letters.filter(l => !l.special), delivered = letters.filter(l => list(st.delivered).includes(l.id)).length;
    const mems = S.memories.filter(m => list(st.mems).includes(m.id)).length;
    const stamps = G.STAMPS.filter(x => (st.flags || {})['st_' + x.id]).length;
    const notes = info.list.filter(r => KEY.includes(r[0])).slice(-4).map(r => sentence(r[0], r[1]));
    ctx.globalAlpha = 1; dash(ctx, []);
    border(ctx);
    // 左：标题、路线与爪印
    text(ctx, '栖湾镇 · 最后一班邮路', 24, 30, 14, INK, { bold: true, max: 228 });
    text(ctx, 'THE LAST MAIL ROUTE', 24, 46, 7, FADE);
    ctx.strokeStyle = 'rgba(155,138,115,.45)'; ctx.lineWidth = 1; dash(ctx, [2, 4]);
    ctx.beginPath(); pts.forEach((p, i) => { if (i) ctx.lineTo(p.x, p.y); else ctx.moveTo(p.x, p.y); }); ctx.stroke(); dash(ctx, []);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1;
      const steps = Math.max(1, Math.floor(len / 13));
      for (let j = 1; j < steps; j++) {
        const t = j / steps, side = j % 2 ? 1 : -1;
        paw(ctx, a.x + dx * t - dy / len * 3 * side, a.y + dy * t + dx / len * 3 * side, 1.7, 'rgba(192,96,58,.55)');
      }
    }
    nodes.forEach((n, i) => {
      const p = pts[i], key = n.kind !== 'map';
      marker(ctx, n, p.x, p.y);
      if (!key && nodes.length > 8) return;
      const lx = Math.min(Math.max(p.x, 50), 226);
      text(ctx, tag(n.kind, n.id), lx, p.y + (i % 2 ? 12 : -11), key ? 9 : 8, key ? INK : FADE, { align: 'center', max: 74 });
    });
    if (nodes.length === 1) text(ctx, '今天的邮路，才刚刚开始。', 60, 236, 9, FADE);
    ctx.strokeStyle = 'rgba(155,138,115,.6)'; dash(ctx, [3, 3]);
    ctx.beginPath(); ctx.moveTo(266, 28); ctx.lineTo(266, 266); ctx.stroke(); dash(ctx, []);
    // 右：邮票、邮戳、进度与摘要
    stampBox(ctx, 404, 22);
    postmark(ctx, 398, 74, dateDot);
    text(ctx, '致 老周：', 280, 118, 12, INK, { bold: true });
    row(ctx, 280, 140, '送达', delivered, letters.length, envelope);
    row(ctx, 280, 158, '记忆', mems, S.memories.length, diamond);
    row(ctx, 280, 176, '邮票', stamps, G.STAMPS.length, square);
    text(ctx, '途中记下：', 280, 198, 9, FADE);
    (notes.length ? notes : ['今天的邮路，才刚刚开始。']).forEach((line, i) => text(ctx, '· ' + line, 284, 213 + i * 13, 9.5, INK, { max: 176 }));
    text(ctx, '—— 阿福', 444, 274, 10, INK, { align: 'right' });
    paw(ctx, 455, 273, 2.2, CLAY);
    const meta = ['栖湾镇 · ' + day.getFullYear() + ' 年 ' + (day.getMonth() + 1) + ' 月 ' + day.getDate() + ' 日'];
    if (info.rebuilt && info.filled) meta.push('按邮包里的记录整理');
    if (skipped) meta.push('只画了最近的 ' + nodes.length + ' 站');
    text(ctx, meta.join(' · '), 24, 276, 8, FADE, { max: 236 });
    return '邮路明信片：送达 ' + delivered + '/' + letters.length + ' 封信，记忆 ' + mems + '/' + S.memories.length + ' 段，邮票 ' + stamps + '/' + G.STAMPS.length + ' 枚。' +
      (notes.length ? '途中记下：' + notes.join('；') + '。' : '');
  }

  /* ---------- 打开与导出 ---------- */
  function note(msg) { const el = G.$('#postcard-note'); if (el) el.textContent = msg; }
  function open() {
    if (!panel) return;
    G.input.clear();
    const canvas = G.$('#postcard-canvas');
    note(''); ready = false;
    try {
      canvas.width = W * SCALE; canvas.height = H * SCALE;
      const ctx = canvas.getContext('2d');
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      canvas.setAttribute('aria-label', draw(ctx, G.state.s, new Date()));
      ready = true;
    } catch (e) {
      console.warn('明信片绘制失败', e);
      note('明信片没画好，关上再打开试试。');
    }
    if (!panel.open) panel.showModal();
    G.audio.play('select');
  }
  function close() { if (panel && panel.open) panel.close(); }
  function exportPNG() {
    const canvas = G.$('#postcard-canvas'), now = new Date();
    const name = 'afu-postcard-' + now.getFullYear() + pad(now.getMonth() + 1) + pad(now.getDate()) + '.png';
    const fail = () => note('这张明信片暂时存不下来。可以截一张图留念，或换个浏览器再试。');
    const give = href => {
      const link = document.createElement('a');
      link.href = href; link.download = name; link.rel = 'noopener';
      document.body.appendChild(link); link.click(); link.remove();
      note('已存为 ' + name + '。没看到下载的话，可以截图留念。');
    };
    const viaData = () => {
      try { const url = canvas.toDataURL('image/png'); if (url.indexOf('data:image/png') !== 0) throw new Error('png'); give(url); }
      catch (e) { fail(); }
    };
    if (!ready || !canvas) return fail();
    try {
      if (!canvas.toBlob || typeof URL === 'undefined' || !URL.createObjectURL) return viaData();
      canvas.toBlob(blob => {
        if (!blob) return viaData();
        try { const url = URL.createObjectURL(blob); give(url); setTimeout(() => URL.revokeObjectURL(url), 4000); }
        catch (e) { viaData(); }
      }, 'image/png');
    } catch (e) { viaData(); }
  }
  function bind() {
    panel = G.$('#postcard');
    if (!panel) return;
    G.$('#postcard-close').onclick = close;
    G.$('#postcard-save').onclick = exportPNG;
    G.$('#postcard-journal').onclick = () => { close(); G.journal.open(); };
    G.$('#bag-postcard').onclick = () => { G.ui.closeBag(); open(); };
    G.input.on(action => {
      if (action === 'postcard' && G.game.canAct()) { open(); return true; }
      return false;
    }, 44);
  }
  if (typeof document !== 'undefined') bind();

  return { open, close, draw, stops, exportPNG };
})();
