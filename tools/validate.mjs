import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext, Script } from 'node:vm';

process.chdir(fileURLToPath(new URL('../', import.meta.url)));
const read = path => readFileSync(path, 'utf8');
const errors = [];
function check(condition, message) { if (!condition) errors.push(message); }
const html = read('index.html');
for (const [, path] of html.matchAll(/(?:src|href)="([^"]+)"/g)) {
  if (!path.startsWith('data:')) check(existsSync(path), '页面引用不存在：' + path);
}
for (const dir of ['js', 'data']) {
  for (const file of readdirSync(dir).filter(name => name.endsWith('.js'))) new Script(read(dir + '/' + file), { filename: file });
}
const context = createContext({ G: {} });
for (const [, path] of html.matchAll(/src="(data\/[^"]+\.js)"/g)) runInContext(read(path), context, { filename: path });
const { STORY: story, MAPS: maps, STAMPS: stamps } = context.G;
function jump(go, owner) {
  if (Array.isArray(go)) go.forEach(branch => jump(branch.go, owner));
  else if (go) check(Object.hasOwn(story.nodes, go), owner + ' → ' + go);
}
const ids = list => Object.fromEntries(list.map(entry => [entry.id, true]));
const refs = { i: story.items, scene: story.scenes, m: ids(story.memories), d: ids(story.letters), peek: ids(story.letters) };
for (const [id, node] of Object.entries(story.nodes)) {
  for (const branch of [node, ...(node.choices || [])]) {
    jump(branch.go, id);
    for (const effect of [].concat(branch.fx || []).flatMap(line => line.split(';'))) {
      const [type, key] = effect.trim().replace(/^-/, '').split(':');
      if (refs[type]) check(Object.hasOwn(refs[type], key), id + ' → ' + effect);
    }
  }
}
function position(map, x, y, owner) {
  const world = maps[map];
  check(world && Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < world.w && y < world.h, owner + ' → ' + [map,x,y]);
}
for (const [id, npc] of Object.entries(story.npcs)) {
  npc.talk.forEach(branch => jump(branch.go, id));
  npc.at.forEach(pos => position(pos.map || 'town', pos.x, pos.y, id));
}
for (const [map, world] of Object.entries(maps)) {
  for (const prop of world.props || []) {
    position(map, prop.x, prop.y, prop.kind);
    jump(prop.talk, map + '/' + prop.kind);
  }
  for (const warp of world.warps || []) {
    position(map, warp.x, warp.y, '出口');
    position(warp.to, warp.tx, warp.ty, map);
  }
  for (const building of world.buildings || []) {
    const door = building.enter;
    if (door) position(door.to, door.x, door.y, building.id);
  }
}
for (const stamp of stamps) position(stamp.map, stamp.x, stamp.y, stamp.id);
// 身体语言：回应指向的动作、心情、居民、地图、物件和区域都必须真实存在
const bodyData = context.G.BODY || { poses: [], reactions: [], moods: {}, props: {} };
const poseIds = new Set(bodyData.poses.map(pose => pose.id)), reactionIds = new Set();
check(bodyData.poses.length === 4 && bodyData.reactions.length > 0, '身体语言数据缺失');
for (const r of bodyData.reactions) {
  const owner = '身体语言 ' + r.id;
  check(typeof r.id === 'string' && !reactionIds.has(r.id), owner + ' → id 重复或缺失');
  reactionIds.add(r.id);
  check(poseIds.has(r.pose), owner + ' → 动作 ' + r.pose);
  check(Object.hasOwn(bodyData.moods, r.mood), owner + ' → 心情 ' + r.mood);
  check(typeof r.text === 'string' && r.text.length > 0, owner + ' → 缺少文字');
  check([r.npc, r.prop, r.area].filter(Boolean).length <= 1 && (r.npc ? !r.map : !!r.map), owner + ' → 目标只能是居民、物件、区域或整张地图之一');
  if (r.npc) check(Object.hasOwn(story.npcs, r.npc), owner + ' → 居民 ' + r.npc);
  const world = r.map && maps[r.map];
  if (r.map) check(!!world, owner + ' → 地图 ' + r.map);
  if (world && r.prop) check(Object.hasOwn(bodyData.props, r.prop) && (world.props || []).some(prop => prop.kind === r.prop), owner + ' → 物件 ' + r.prop);
  if (world && r.area) check((world.areas || []).some(area => area.name === r.area), owner + ' → 区域 ' + r.area);
}
check(new Set(bodyData.reactions.map(r => r.npc).filter(Boolean)).size >= 8 && bodyData.reactions.some(r => r.prop) && bodyData.reactions.some(r => r.area), '身体语言回应覆盖不足');
for (const id of poseIds) check(html.includes('data-pose="' + id + '"'), '触屏动作条缺少 ' + id);
const storage = new Map();
context.localStorage = { getItem: key => storage.get(key), setItem: (key, value) => storage.set(key, value) };
runInContext(read('js/state.js'), context);
const state = context.G.state, saveKey = 'afu-mail-route/save/v1';
storage.set(saveKey, '{');
check(!state.hasSave() && !state.load(), '损坏 JSON 应留在标题页');
storage.set(saveKey, JSON.stringify({ flags: { intro_done: true }, delivered: ['hai'], items: null, player: { map: 'missing', x: 1, y: 1 } }));
check(state.load() && state.s.flags.intro_done && state.s.counters.delivered === 1 && !state.s.player && !state.s.items.length, '旧档恢复失败');
state.s.history.push(['阿福', '汪']); state.s.pinned = 'L_lin'; state.save();
check(state.load() && state.s.history[0][1] === '汪' && state.s.pinned === 'L_lin', '日志存档往返失败');
storage.set('afu-mail-route/meta/v1', '{"ach":2,"mems":["m_rain"]}');
check(!state.meta().ach.length && state.meta().mems.includes('m_rain'), '图鉴恢复失败');
storage.set(saveKey, JSON.stringify({ flags: {}, counters: { stamps: 2, sniffs: 'x' } }));
check(state.load() && state.s.counters.sniffs === 0 && state.s.counters.stamps === 2, '感知计数旧档恢复失败');
storage.set(saveKey, JSON.stringify({ flags: {}, counters: { stamps: 1 } }));
check(state.load() && Object.keys(state.s.reactions).length === 0 && state.s.counters.poses === 0, '旧档缺少身体语言记录时应补默认值');
storage.set(saveKey, JSON.stringify({ flags: {}, reactions: { cat_sit: 2, bad: 'x', neg: -1, 'a-b': 1 }, counters: { poses: 3 } }));
check(state.load() && state.s.reactions.cat_sit === 2 && Object.keys(state.s.reactions).length === 1 && state.s.counters.poses === 3, '身体语言记录读档过滤失败');
state.s.reactions.zhou_sit = 1; state.save();
check(state.load() && state.s.reactions.zhou_sit === 1 && state.s.reactions.cat_sit === 2, '身体语言记录存档往返失败');
storage.set(saveKey, JSON.stringify({ flags: {}, reactions: [1, 2] }));
check(state.load() && !Array.isArray(state.s.reactions) && Object.keys(state.s.reactions).length === 0, '身体语言记录类型容错失败');
// 邮路明信片：轨迹只收已知种类与地图、有上限；旧档没有轨迹时按已完成的事补路线，绘制不报错、不空白
storage.set(saveKey, JSON.stringify({ flags: {}, delivered: ['hai'], mems: ['m_rain'] }));
check(state.load() && Array.isArray(state.s.trail) && state.s.trail.length === 0, '旧档缺少邮路轨迹时应补空列表');
storage.set(saveKey, JSON.stringify({ flags: {}, trail: [['map', 'woods', 'woods', 12], ['deliver', 'hai', 'town', 30], ['bad', 'x', 'town', 1], ['map', 'x', 'nowhere', 1], ['stamp', 's1', 'post_in', -1], 'x', ['memory', 'm_rain', 'town', 5, 9]] }));
check(state.load() && state.s.trail.length === 2 && state.s.trail[1][1] === 'hai', '邮路轨迹读档过滤失败');
for (let i = 0; i < 90; i++) state.mark('map', i % 2 ? 'town' : 'woods');
state.apply('d:lin');
check(state.s.trail.length <= 40 && state.s.trail.some(row => row[1] === 'hai') && state.s.trail.at(-1)[1] === 'lin', '邮路轨迹上限或截断失败');
state.save();
check(state.load() && state.s.trail.length <= 40 && state.s.trail.at(-1)[0] === 'deliver', '邮路轨迹存档往返失败');
storage.set(saveKey, JSON.stringify({ flags: {}, trail: { a: 1 } }));
check(state.load() && Array.isArray(state.s.trail) && !state.s.trail.length, '邮路轨迹类型容错失败');
const postcardSrc = read('js/postcard.js'), gameSrc = read('js/game.js');
runInContext(postcardSrc, context);
const fakeCalls = [];
const fakeCtx = new Proxy({}, { get: (target, key) => key in target ? target[key] : (...args) => { fakeCalls.push([key, ...args]); }, set: (target, key, value) => { target[key] = value; return true; } });
storage.set(saveKey, JSON.stringify({ flags: { st_s1: true, final_read: true }, delivered: ['hai', 'lin'], mems: ['m_rain', 'm_sea'] }));
state.load();
const oldCard = context.G.postcard.stops(state.s);
check(oldCard.rebuilt && ['hai', 'm_rain', 'm_sea', 's1', 'afu'].every(id => oldCard.list.some(row => row[1] === id)), '旧档明信片没有按已送达 / 记忆 / 邮票补路线');
let cardSummary = '';
try {
  cardSummary = context.G.postcard.draw(fakeCtx, state.s, new Date(2026, 11, 11));
  state.reset(); context.G.postcard.draw(fakeCtx, state.s, null);
} catch (e) { errors.push('明信片绘制报错：' + e.message); }
const written = fakeCalls.filter(call => call[0] === 'fillText').map(call => String(call[1]));
check(typeof cardSummary === 'string' && cardSummary.length > 0 && written.some(t => t.includes('2026')) && written.some(t => t.includes('老海')) && written.includes('2/5'), '旧档明信片绘制为空或缺少日期、送达进度');
check(html.indexOf('js/postcard.js') > html.indexOf('js/journal.js') && html.indexOf('js/postcard.js') < html.indexOf('js/game.js'), 'postcard.js 加载顺序错误');
check(html.includes('id="postcard"') && html.includes('id="bag-postcard"') && html.includes('id="postcard-save"'), '缺少明信片入口或保存按钮');
check(read('js/journal.js').includes('data-action="postcard"') && read('js/input.js').includes("KeyK: 'postcard'"), '日志或键盘缺少明信片入口');
check(!['G.state.apply', 'G.state.save', 'G.state.mark'].some(text => postcardSrc.includes(text)), 'postcard.js 不应改动存档');
check(["G.state.mark('map'", "G.state.mark('stamp'", "G.state.mark('final'"].every(text => gameSrc.includes(text)), '地图切换、邮票或拆信没有记入邮路轨迹');
const extrasSrc = read('js/extras.js');
check(/sense: true/.test(extrasSrc) && /k: 'sense'/.test(extrasSrc), '感知动效设置缺失');
check(html.indexOf('js/sense.js') > html.indexOf('js/journal.js') && html.indexOf('js/sense.js') < html.indexOf('js/game.js'), 'sense.js 加载顺序错误');
check(html.includes('data-key="sniff"'), '触屏缺少嗅闻入口');
const bodySrc = read('js/body.js');
check(html.indexOf('js/body.js') > html.indexOf('js/sense.js') && html.indexOf('js/body.js') < html.indexOf('js/game.js'), 'body.js 加载顺序错误');
check(html.indexOf('data/story-body.js') > 0 && html.indexOf('data/story-body.js') < html.indexOf('js/state.js'), 'story-body.js 加载顺序错误');
check(html.includes('id="t-pose"') && html.includes('id="pose-bar" class="hidden"'), '触屏缺少折叠的身体语言入口');
check(read('js/input.js').includes("KeyC: 'pose'"), 'C 键没有绑定身体语言');
check(!['G.state.apply', 'flags[', 'items.push', '.delivered'].some(text => bodySrc.includes(text)), 'body.js 不应改动剧情状态');
if (errors.length) { console.error('检查失败：\n' + errors.join('\n')); process.exitCode = 1; }
else console.log('通过：本地引用、脚本语法、' + Object.keys(story.nodes).length + ' 个节点及剧情效果、' + Object.keys(maps).length + ' 张地图与传送目标、' + bodyData.reactions.length + ' 条身体语言回应、旧档恢复、日志存档与邮路明信片。');
