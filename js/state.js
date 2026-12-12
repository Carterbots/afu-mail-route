/* 游戏状态：旗标、物品、计数器、记忆、已送达的信。
   条件与效果都是短字符串，剧本作者只需要写字符串（语法见 docs/剧本编写指南.md）。 */
G.state = (function () {
  const KEY = 'afu-mail-route/save/v1';
  const META = 'afu-mail-route/meta/v1';
  let s = fresh();

  function fresh() {
    return { flags: {}, items: [], counters: { delivered: 0, memories: 0, peek: 0, kindness: 0, stamps: 0, sniffs: 0, poses: 0 }, mems: [], delivered: [], peeked: [], player: null, started: Date.now(), played: 0, seen: {}, goal: null, pinned: null, history: [], reactions: {}, trail: [] };
  }

  /* ---------- 条件 ---------- */
  function atom(a) {
    a = a.trim();
    if (!a) return true;
    if (a[0] === '!') return !atom(a.slice(1));
    const m = a.match(/^c:(\w+)\s*(>=|<=|==|>|<)\s*(-?\d+)$/);
    if (m) {
      const v = s.counters[m[1]] || 0, n = +m[3];
      return { '>=': v >= n, '<=': v <= n, '==': v === n, '>': v > n, '<': v < n }[m[2]];
    }
    const [k, name] = a.split(':');
    if (k === 'f') return !!s.flags[name];
    if (k === 'i') return s.items.includes(name);
    if (k === 'm') return s.mems.includes(name);
    if (k === 'd') return s.delivered.includes(name);
    if (k === 'p') return s.peeked.includes(name);
    console.warn('未知条件', a);
    return false;
  }
  function test(cond) {
    if (!cond) return true;
    return cond.split('|').some((part) => part.split('&').every(atom));
  }

  /* ---------- 效果 ---------- */
  // 返回需要界面处理的事件（提示、音效、过场）
  function apply(fx) {
    const events = [];
    if (!fx) return events;
    const list = Array.isArray(fx) ? fx : fx.split(';');
    list.forEach((raw) => {
      const e = raw.trim();
      if (!e) return;
      const neg = e[0] === '-';
      const body = neg ? e.slice(1) : e;
      const idx = body.indexOf(':');
      const k = idx < 0 ? body : body.slice(0, idx);
      const v = idx < 0 ? '' : body.slice(idx + 1);
      switch (k) {
        case 'f': if (neg) delete s.flags[v]; else s.flags[v] = true; break;
        case 'i':
          if (neg) { s.items = s.items.filter((x) => x !== v); }
          else if (!s.items.includes(v)) { s.items.push(v); events.push({ type: 'item', id: v }); }
          break;
        case 'c': {
          const m = v.match(/^(\w+)([+-]\d+)$/);
          if (m) s.counters[m[1]] = (s.counters[m[1]] || 0) + +m[2];
          break;
        }
        case 'm':
          if (!s.mems.includes(v)) { s.mems.push(v); s.counters.memories = s.mems.length; events.push({ type: 'memory', id: v }); mark('memory', v); }
          break;
        case 'd':
          if (!s.delivered.includes(v)) { s.delivered.push(v); s.counters.delivered = s.delivered.length; events.push({ type: 'deliver', id: v }); mark('deliver', v); }
          break;
        case 'peek':
          if (!s.peeked.includes(v)) { s.peeked.push(v); s.counters.peek = s.peeked.length; events.push({ type: 'peek', id: v }); }
          break;
        case 'sfx': events.push({ type: 'sfx', id: v }); break;
        case 'toast': events.push({ type: 'toast', text: v }); break;
        case 'scene': events.push({ type: 'scene', id: v }); break;
        case 'bell': events.push({ type: 'bell' }); break;
        case 'end': events.push({ type: 'end' }); break;
        case 'mini': events.push({ type: 'mini', id: v }); break;
        default: console.warn('未知效果', e);
      }
    });
    return events;
  }

  /* ---------- 邮路轨迹（明信片用） ----------
     只记地图切换和关键节点（送达、记忆、邮票、拆开“阿福 收”），不记每一步。
     每条是 [种类, id, 地图, 游玩秒数]；超过上限先丢最早的地图切换，关键节点尽量留下。 */
  const TRAIL_MAX = 40, TRAIL_KINDS = ['map', 'deliver', 'memory', 'stamp', 'final'];
  const known = map => !!(G.MAPS && Object.prototype.hasOwnProperty.call(G.MAPS, map));
  function mark(kind, id) {
    if (!TRAIL_KINDS.includes(kind) || typeof id !== 'string' || !id) return;
    if (kind === 'map' && !known(id)) return;
    const trail = s.trail, last = trail[trail.length - 1];
    if (kind === 'map' ? last && last[0] === 'map' && last[1] === id : trail.some(row => row[0] === kind && row[1] === id)) return;
    const here = G.map && known(G.map.id) ? G.map.id : 'town';
    trail.push([kind, id, kind === 'map' ? id : here, Math.floor(s.played) || 0]);
    while (trail.length > TRAIL_MAX) {
      const i = trail.findIndex(row => row[0] === 'map');
      trail.splice(i >= 0 ? i : 0, 1);
    }
  }
  function trailRow(row) {
    return Array.isArray(row) && row.length === 4 && TRAIL_KINDS.includes(row[0]) && typeof row[1] === 'string' && row[1].length > 0 && row[1].length <= 40 &&
      typeof row[2] === 'string' && known(row[2]) && (row[0] !== 'map' || row[1] === row[2]) && Number.isSafeInteger(row[3]) && row[3] >= 0;
  }

  /* ---------- 存档 ---------- */
  function save(player) {
    if (player) s.player = { x: player.tx, y: player.ty, dir: player.dir, map: G.map ? G.map.id : 'town' };
    try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 隐私模式下忽略 */ }
  }
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const strings = value => Array.isArray(value) ? [...new Set(value.filter(entry => typeof entry === 'string'))] : [];
  function readSave() {
    try {
      const raw = localStorage.getItem(KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      if (!record(data) || !record(data.flags)) return false;
      const next = fresh();
      for (const key of ['items', 'mems', 'delivered', 'peeked']) next[key] = strings(data[key]);
      next.flags = data.flags;
      if (record(data.seen)) next.seen = data.seen;
      // 身体语言“见过几次”：只收正整数，键名只许字母、数字和下划线
      if (record(data.reactions)) for (const [key, count] of Object.entries(data.reactions))
        if (/^[a-z0-9_]+$/i.test(key) && Number.isSafeInteger(count) && count > 0) next.reactions[key] = count;
      for (const [key, count] of Object.entries(record(data.counters) ? data.counters : {}))
        if (Number.isSafeInteger(count) && count >= 0) next.counters[key] = count;
      next.counters.delivered = next.delivered.length;
      next.counters.memories = next.mems.length;
      for (const key of ['started', 'played']) if (Number.isFinite(data[key])) next[key] = data[key];
      for (const key of ['goal', 'pinned']) if (typeof data[key] === 'string') next[key] = data[key];
      if (Array.isArray(data.history)) next.history = data.history.slice(-60).filter(row => Array.isArray(row) && row.length === 2 && row.every(entry => typeof entry === 'string'));
      if (Array.isArray(data.trail)) next.trail = data.trail.filter(trailRow).slice(-TRAIL_MAX).map(row => row.slice());
      const pos = data.player, world = G.MAPS[pos?.map || 'town'];
      if (world && pos && Number.isInteger(pos.x) && pos.x >= 0 && pos.x < world.w && Number.isInteger(pos.y) && pos.y >= 0 && pos.y < world.h)
        next.player = { ...pos, dir: ['up','down','left','right'].includes(pos.dir) ? pos.dir : 'down' };
      return next;
    } catch (e) { return false; }
  }
  function hasSave() { return !!readSave(); }
  function load() { const next = readSave(); if (next) s = next; return !!next; }
  function reset() { s = fresh(); try { localStorage.removeItem(KEY); } catch (e) { /* */ } }

  function meta() {
    let m; try { m = JSON.parse(localStorage.getItem(META)); } catch (e) { /* */ }
    return { endings: strings(m?.endings), ach: strings(m?.ach), mems: strings(m?.mems) };
  }
  function saveMeta(m) { try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) { /* */ } }
  function recordEnding(id) {
    const m = meta();
    if (!m.endings.includes(id)) m.endings.push(id);
    try { localStorage.setItem(META, JSON.stringify(m)); } catch (e) { /* */ }
  }

  return {
    get s() { return s; },
    test, apply, mark, save, load, hasSave, reset, meta, saveMeta, recordEnding,
    flag: (n) => !!s.flags[n],
  };
})();
