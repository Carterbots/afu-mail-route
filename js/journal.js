G.journal = (function () {
  const panel = G.$('#journal'), body = G.$('#journal-body');
  const story = G.STORY;

  function record(speaker, words) {
    const history = G.state.s.history;
    history.push([speaker, words]);
    if (history.length > 60) history.shift();
  }

  function anchor(id) {
    const test = G.state.test;
    switch (id) {
      case 'L_hai': return 'hai';
      case 'L_lin': return test('f:lin_where | f:lin_met') ? 'lin' : test('f:bakery_seen') ? 'qian' : 'bakery';
      case 'L_yu': return test('f:yu_missing') ? 'yu' : 'teacher';
      case 'L_chen': return 'chen';
      case 'L_mu': return test('f:mu_where') ? 'mu' : test('f:easel_seen') ? 'qian' : 'obj_easel';
      case 'L_afu': return test('f:final_read') ? 'nurse' : null;
      case 'Q_light': return test('f:light_on') ? 'tang' : test('i:lhkey & i:lamp_oil') ? 'lighthouse' : test('i:lhkey') ? 'qian' : 'pick_lhkey';
      case 'Q_tree': return test('i:treeletters') ? 'xiaowu' : 'obj_hollow';
      case 'Q_bottle': return test('i:reply_bottle') ? 'hai' : 'yu';
      case 'Q_lost': return test('i:lost_shoe') ? 'jie' : test('i:lost_glasses') ? 'liu' : 'qian';
      default: return 'xiaowu';
    }
  }

  function locate(key) {
    const position = story.npcs[key]?.at.find(pos => G.state.test(pos.if));
    if (position) return { map: 'town', ...position };
    for (const [map, world] of Object.entries(G.MAPS)) {
      const place = world.buildings?.find(building => building.id === key) ||
        world.props?.find(prop => prop.talk === key && G.state.test(prop.if));
      if (place) return { map, x: place.x + (place.door || 0), y: place.y + (place.h || 0) };
    }
  }

  function sniff() {
    const guide = G.settings.get('guide');
    G.state.s.counters.sniffs = (G.state.s.counters.sniffs || 0) + 1;
    G.sense.pulse('sniff', G.game.player.tx, G.game.player.ty);
    if (guide === 'off') return G.ui.toast('嗅闻提示已关闭。');
    const goal = G.extras.goal(), target = locate(anchor(goal.id));
    let clue = goal.hint;
    if (guide === 'near' && target) {
      if (target.map !== G.map.id) clue = '这缕气味来自' + G.MAPS[target.map].name + '。';
      else {
        const dx = target.x - G.game.player.tx, dy = target.y - G.game.player.ty;
        const bearing = (Math.abs(dx) > 2 ? dx < 0 ? '西' : '东' : '') + (Math.abs(dy) > 2 ? dy < 0 ? '北' : '南' : '');
        clue = bearing ? '风从' + bearing + '边捎来一缕气味。' : '熟悉的气味就在身旁。';
      }
    }
    G.ui.toast('嗅嗅……' + clue, 3900);
  }

  function open(historyOnly = false) {
    G.input.clear();
    G.$('#journal-title').textContent = historyOnly ? '最近的交谈' : '邮路日志';
    const state = G.state.s;
    if (historyOnly) {
      body.innerHTML = state.history.map(([name, words]) => '<p><b>' + G.esc(name) + '</b>　' + G.esc(words) + '</p>').join('') || '还没有读过的对话。';
    } else {
      const current = G.extras.goal();
      body.innerHTML = '<button data-action="sniff">嗅闻当前线索 N</button> <button data-action="history">交谈回看 H</button> <button data-action="body">无声的话</button> <button data-action="postcard">邮路明信片 K</button>' +
        '<p>收集 · 记忆 ' + state.mems.length + '/' + story.memories.length + '　邮票 ' + state.counters.stamps + '/' + G.STAMPS.length + '</p>' +
        G.extras.lines().map(line => '<section><b>' + (line.side ? '支线' : '主线') + ' · ' + G.esc(line.title) + '</b><p>' + G.esc(line.hint) + '</p>' +
          (line.done ? '✓ 已完成' : '<button data-pin="' + line.id + '">' + (state.pinned === line.id ? '取消钉住' : current.id === line.id ? '钉住当前目标' : '追踪并钉住') + '</button>') + '</section>').join('');
    }
    if (!panel.open) panel.showModal();
    body.scrollTop = historyOnly ? body.scrollHeight : 0;
  }

  body.addEventListener('click', event => {
    const { action, pin } = event.target.dataset;
    if (action === 'history') open(true);
    if (action === 'journal') open();
    if (action === 'body') G.body.log();
    if (action === 'postcard') { panel.close(); G.postcard.open(); }
    if (action === 'sniff') { panel.close(); G.ui.closeBag(); sniff(); }
    if (pin) {
      G.state.s.pinned = G.state.s.pinned === pin ? null : pin;
      G.state.s.goal = pin;
      G.extras.refresh(); G.state.save(G.game.player); open();
      body.querySelector('[data-pin="' + pin + '"]').focus();
    }
  });
  G.$('#journal-close').onclick = () => panel.close();
  G.$('#bag-journal').onclick = () => open();
  G.$('#recall').onclick = event => { event.stopPropagation(); open(true); };
  G.input.on(action => {
    if (action === 'history' && (G.game.canAct() || G.dialogue.active) && !G.ui.sceneOpen) { open(true); return true; }
    if (G.game.canAct() && action === 'journal') { open(); return true; }
    if (G.game.canAct() && action === 'sniff') { sniff(); return true; }
    return false;
  }, 45);
  return { open, record, sniff, target: () => locate(anchor(G.extras.goal().id)) };
})();
