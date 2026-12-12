/* 狗的感知层：N 嗅闻放出气味扩散，X 汪放出声波，短暂标出附近能感知到的东西。
   只是表现层：不挡路、不改剧情；范围、持续时间、冷却都有限；设置“感知动效”可关闭。
   标记靠形状区分（不只靠颜色）：○人 ◇记忆 ☆收集品 ▽可互动点 ✉信件目标；
   嗅闻外框为虚线纹理，汪为实心角标。 */
G.sense = (function () {
  const T = G.TILE, S = G.STORY;
  const CFG = { sniff: { range: 6, life: 2.8, cd: 4 }, bark: { range: 4, life: 1.6, cd: 2.5 } };
  const cool = { sniff: 0, bark: 0 };
  let wave = null;

  // 这个人接下来的话里，有没有还没想起的记忆
  function memoryAhead(go) {
    for (let id = go, g = 0; id && g < 12; g++) {
      const n = S.nodes[id];
      if (!n) return false;
      const fx = [].concat(n.fx || [], ...(n.choices || []).map(c => c.fx || [])).flatMap(f => String(f).split(';'));
      for (const e of fx) { const m = e.trim().match(/^m:(\w+)$/); if (m && !G.state.s.mems.includes(m[1])) return true; }
      id = typeof n.go === 'string' ? n.go : ((n.go || []).find(x => G.state.test(x.if)) || {}).go;
    }
    return false;
  }

  function collect(kind, cx, cy, range) {
    const marks = [], near = (x, y) => Math.max(Math.abs(x - cx), Math.abs(y - cy)) <= range && !(x === cx && y === cy);
    for (const id in S.npcs) {
      const p = G.game.npcPos(id);
      if (!p || !near(p.x, p.y)) continue;
      const entry = (S.npcs[id].talk || []).find(e => G.state.test(e.if));
      marks.push({ x: p.x, y: p.y, type: kind === 'sniff' && entry && memoryAhead(entry.go) ? 'memory' : 'npc' });
    }
    for (const p of G.map.def.props || []) {
      if (!G.state.test(p.if) || !near(p.x, p.y)) continue;
      if (p.stamp || /^pick_/.test(p.talk || '')) { if (kind === 'sniff') marks.push({ x: p.x, y: p.y, type: 'collect' }); }
      else if (p.talk) marks.push({ x: p.x, y: p.y, type: 'interact' });
    }
    for (const b of G.map.def.buildings || []) {
      if (!b.enter) continue;
      const d = G.map.doorOf(b);
      if (near(d.x, d.y)) marks.push({ x: d.x, y: d.y, type: 'interact' });
    }
    // 信件目标只在嗅闻提示为“方向”时标出，与 guide 三档一致
    if (kind === 'sniff' && G.settings.get('guide') === 'near') {
      const t = G.journal.target();
      if (t && t.map === G.map.id && near(t.x, t.y)) {
        const hit = marks.find(m => m.x === t.x && m.y === t.y);
        if (hit) hit.letter = true; else marks.push({ x: t.x, y: t.y, type: 'letter' });
      }
    }
    return marks;
  }

  function pulse(kind, x, y) {
    if (!G.settings.get('sense') || cool[kind] > 0) return false;
    const c = CFG[kind];
    cool[kind] = c.cd;
    wave = { kind, map: G.map.id, x, y, t: 0, life: c.life, range: c.range, marks: collect(kind, x, y, c.range) };
    return true;
  }
  function update(dt) {
    cool.sniff = Math.max(0, cool.sniff - dt); cool.bark = Math.max(0, cool.bark - dt);
    if (wave && (wave.t += dt) > wave.life) wave = null;
  }

  const PATH = {
    npc: (c, x, y) => c.arc(x, y, 3.5, 0, Math.PI * 2),
    memory: (c, x, y) => { c.moveTo(x, y - 4); c.lineTo(x + 4, y); c.lineTo(x, y + 4); c.lineTo(x - 4, y); c.closePath(); },
    collect: (c, x, y) => { for (let i = 0; i < 10; i++) { const r = i % 2 ? 1.8 : 4.5, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.closePath(); },
    interact: (c, x, y) => { c.moveTo(x - 4, y - 3); c.lineTo(x + 4, y - 3); c.lineTo(x, y + 3); c.closePath(); },
    letter: (c, x, y) => c.rect(x - 5, y - 3.5, 10, 7),
  };
  function icon(ctx, type, x, y) {
    ctx.beginPath(); PATH[type](ctx, x, y); ctx.fill(); ctx.stroke();
    if (type === 'letter') { ctx.beginPath(); ctx.moveTo(x - 5, y - 3.5); ctx.lineTo(x, y + 0.5); ctx.lineTo(x + 5, y - 3.5); ctx.stroke(); }
    if (type === 'npc') { ctx.fillStyle = '#2b2118'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); ctx.fillStyle = '#f6ecd9'; }
  }
  function mark(ctx, m, a, kind) {
    const x0 = m.x * T, y0 = m.y * T;
    ctx.globalAlpha = a * 0.75; ctx.strokeStyle = '#f6ecd9'; ctx.fillStyle = '#f6ecd9';
    if (kind === 'sniff') { ctx.setLineDash([1, 2]); ctx.strokeRect(x0 + 0.5, y0 + 0.5, T - 1, T - 1); ctx.setLineDash([]); }
    else [[0, 0, 3, 1], [0, 0, 1, 3], [T - 3, 0, 3, 1], [T - 1, 0, 1, 3], [0, T - 1, 3, 1], [0, T - 3, 1, 3], [T - 3, T - 1, 3, 1], [T - 1, T - 3, 1, 3]]
      .forEach(([x, y, w, h]) => ctx.fillRect(x0 + x, y0 + y, w, h));
    ctx.globalAlpha = a; ctx.strokeStyle = '#2b2118'; ctx.fillStyle = '#f6ecd9';
    icon(ctx, m.type, x0 + 8, y0 + T + 3);
    if (m.letter) icon(ctx, 'letter', x0 + 8, y0 - 6);
  }

  function draw(ctx) {
    if (!wave || wave.map !== G.map.id || !G.settings.get('sense')) return;
    const w = wave, cx = w.x * T + 8, cy = w.y * T + 8, R = (w.range + 0.5) * T;
    const grow = Math.min(1, w.t / (w.life * 0.45)), fade = Math.max(0, Math.min(1, (w.life - w.t) / 0.6));
    ctx.save(); ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const r = R * Math.max(0, grow - i * 0.18);
      if (r < 2) continue;
      ctx.globalAlpha = 0.5 * fade * (1 - i * 0.25);
      ctx.beginPath();
      if (w.kind === 'sniff') { ctx.setLineDash([2, 3]); ctx.lineDashOffset = -w.t * 8; ctx.strokeStyle = '#d8e6a0'; ctx.ellipse(cx, cy, r, r * 0.8, 0, 0, Math.PI * 2); }
      else { ctx.setLineDash([]); ctx.strokeStyle = '#f6ecd9'; ctx.arc(cx, cy, r, 0, Math.PI * 2); }
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const m of w.marks) {
      const d = Math.hypot(m.x - w.x, m.y - w.y) * T, edge = R * grow + 4;
      if (d <= edge) mark(ctx, m, fade * Math.min(1, (edge - d) / 12), w.kind);
    }
    ctx.restore();
  }

  return { pulse, update, draw, ready: kind => cool[kind] <= 0 };
})();
