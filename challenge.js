/* A challenge adds a goal to an ordinary life. Its progress comes from the same
   choices, stages and organ levels that the game saves for a normal run. */
(() => {
  'use strict';
  const trials = [
    {
      id: 'apex', species: 'trex', title: ['霸主试炼', 'Apex trial'],
      goal: ['达成 30 点霸主路线并完成两次抉择。选择霸主天赋和带剑标记的手牌。', 'Reach 30 Tyrant points and make two decisions. Look for the Tyrant talent and cards with the sword symbol.'],
      counts: life => [life.pathScores?.tyrant || 0, life.decisionsMadeCount || 0],
      labels: [['霸主点', 'Tyrant points'], ['抉择', 'Decisions']], targets: [30, 2]
    },
    {
      id: 'crossroads', species: 'modern_human', title: ['人生岔路', 'Crossroads'],
      goal: ['完成三次人生抉择，累积 16 点先驱路线。留意带星系标记的选项。', 'Make three life decisions and earn 16 Pioneer points. Look for choices with the galaxy symbol.'],
      counts: life => [life.decisionsMadeCount || 0, life.pathScores?.pioneer || 0],
      labels: [['抉择', 'Decisions'], ['先驱点', 'Pioneer points']], targets: [3, 16]
    },
    {
      id: 'mosaic', species: 'trex', title: ['镶嵌进化', 'Mosaic evolution'],
      goal: ['让三种不同器官达到 1 级，并完成两次抉择。天赋、手牌和工坊的强化都计入。', 'Raise three different organs to level 1 and make two decisions. Talents, cards and workshop upgrades all count.'],
      counts: life => [Object.values(life.organLevels || {}).filter(level => level >= 1).length, life.decisionsMadeCount || 0],
      labels: [['已强化器官', 'Upgraded organs'], ['抉择', 'Decisions']], targets: [3, 2]
    }
  ];
  const getTrial = id => trials.find(trial => trial.id === id);
  const text = pair => pair[state.resolvedLang === 'en' ? 1 : 0];
  const params = new URLSearchParams(location.search);
  const invited = getTrial(params.get('challenge'));
  const mark = params.get('beat') || '';
  const beat = invited && params.getAll('beat').length === 1 && /^(?:[1-9]|1[0-9]|20)$/.test(mark) ? Number(mark) : 0;
  let selectedByPlayer = invited;
  const today = () => trials[Math.floor(Date.now() / 86400000) % trials.length];
  const selected = () => selectedByPlayer || today();
  const best = new Map();
  const prefix = 'oneIn46B_challenge_v1.';
  let storageWorks = true;
  let ready = false;
  let renderedLobby = '';
  const renderedRun = new Map();
  const action = 'px-3 py-2 rounded-xl border border-cyan-700 bg-slate-900 text-cyan-100 text-sm font-bold';
  const card = 'space-y-2 p-4 rounded-2xl border border-cyan-800 bg-slate-900/90';
  const elem = (id) => document.getElementById(id);

  // A separate presence flag for each achievable stage makes simultaneous
  // improvements in two tabs merge without replacing a better score.
  function loadBest() {
    try {
      for (const trial of trials) {
        for (let stage = 1; stage <= 20; stage++) {
          if (localStorage.getItem(prefix + trial.id + '.' + stage) === '1') {
            best.set(trial.id, Math.min(best.get(trial.id) ?? Infinity, stage));
            break;
          }
        }
      }
    } catch { storageWorks = false; }
  }

  function observe(life) {
    const run = life?.challengeRun;
    const trial = getTrial(run?.id);
    if (!trial || trial.species !== life.species?.id || run.stage != null) return;
    if (trial.counts(life).every((n, i) => n >= trial.targets[i])) {
      run.stage = Math.max(1, Math.min(20, life.currentTick));
      window.playtestMetrics?.record('challengeCompleted');
    }
  }

  function personalBest(trial) {
    const stage = best.get(trial.id);
    return stage ? toText('个人最佳：第 ' + stage + ' 阶段达标', 'Personal best: cleared at stage ' + stage) :
      toText('还没有达标记录', 'No clear recorded yet');
  }

  function refresh() {
    if (!ready) return;
    const life = state.activeLife;
    const run = life?.challengeRun;
    const trial = getTrial(run?.id);
    const cleared = Number.isInteger(run?.stage) && run.stage >= 1 && run.stage <= 20;
    if (trial && trial.species === life.species?.id && cleared && run.stage < (best.get(trial.id) ?? Infinity)) {
      best.set(trial.id, run.stage);
      try { localStorage.setItem(prefix + trial.id + '.' + run.stage, '1'); }
      catch { storageWorks = false; }
    }
    const choice = selected();
    const heading = invited === choice ? toText('好友挑战', 'Invited challenge') :
      choice === today() ? toText('今日挑战', "Today’s challenge") : toText('自由挑战', 'Open challenge');
    const sig = JSON.stringify([state.resolvedLang, heading, choice.id, best.get(choice.id), storageWorks]);
    if (sig !== renderedLobby) {
      renderedLobby = sig;
      const lobby = elem('challengeLobby');
      lobby.className = card;
      lobby.innerHTML = '<h3 class="text-lg font-bold text-cyan-200">' + heading + '</h3>' +
        '<label for="challengeSelect" class="sr-only">' + toText('选择挑战', 'Choose a challenge') + '</label>' +
        '<select id="challengeSelect" class="' + action + '">' + trials.map(t =>
          '<option value="' + t.id + '"' + (t === choice ? ' selected' : '') + '>' + text(t.title) + '</option>').join('') + '</select>' +
        '<p class="text-sm text-slate-200">' + text(choice.goal) + '</p>' +
        (choice === invited && beat ? '<p id="challengeInvitationTarget" class="text-sm text-amber-200">' +
          (beat === 1 ? toText('好友在第 1 阶段达标，试试看能否追平。', 'Your friend cleared at stage 1. Can you match it?') :
           toText('好友在第 ' + beat + ' 阶段达标，试试看能否更早。', 'Your friend cleared at stage ' + beat + '. Can you clear earlier?')) + '</p>' : '') +
        '<p class="text-xs text-cyan-200">' + personalBest(choice) + ' · ' +
        (storageWorks ? toText('以更早阶段达标刷新纪录', 'Clear at an earlier stage to beat it') : toText('本次记录仅在当前页面保留', 'Record kept for this page only')) + '</p>' +
        '<div class="flex flex-wrap gap-2"><button type="button" class="' + action + '" data-trial="start">' + toText('开始这项挑战', 'Start challenge') +
        '</button><button type="button" class="' + action + '" data-trial="share">' + toText('邀请好友同题', 'Invite a friend') + '</button></div>' +
        '<div data-invite aria-live="polite"></div>';
    }
    for (const id of ['challengeActive', 'challengeEnding']) {
      const panel = elem(id);
      if (!panel) continue;
      panel.hidden = !trial || trial.species !== life?.species?.id;
      if (panel.hidden) { renderedRun.delete(id); continue; }
      const counts = trial.counts(life);
      const line = counts.map((n, i) => text(trial.labels[i]) + ' ' + Math.min(n,trial.targets[i]) + '/' + trial.targets[i]).join(' · ');
      const status = cleared ? toText('第 ' + run.stage + ' 阶段达标', 'Cleared at stage ' + run.stage) :
        (life.isDead ? toText('本局挑战结束', 'Challenge ended') : toText('挑战进行中', 'Challenge in progress'));
      const sig = JSON.stringify([state.resolvedLang, trial.id, line, status, best.get(trial.id)]);
      if (renderedRun.get(id) === sig) continue;
      renderedRun.set(id, sig);
      panel.className = card;
      panel.innerHTML = '<h3 class="font-bold text-cyan-200">' + text(trial.title) + '</h3><p class="text-sm">' + status + ' · ' + line + '</p>' +
        (id === 'challengeEnding' || cleared ? '<p class="text-xs text-cyan-200">' + personalBest(trial) + '</p>' : '') +
        (id === 'challengeEnding' ? '<div class="flex flex-wrap gap-2"><button type="button" class="' + action + '" data-trial="again">' + toText('再挑战一次', 'Try again') + '</button><button type="button" class="' + action + '" data-trial="share">' + toText('邀请好友同题', 'Invite a friend') + '</button></div><div data-invite aria-live="polite"></div>' : '');
    }
  }

  function start(trial) {
    if (!prepareBirthRegistration(trial.species, false, null, {challengeId: trial.id})) return;
    window.playtestMetrics?.record('challengeStarted');
    refresh();
    elem('birthSpeciesTitle')?.scrollIntoView({block: 'nearest'});
  }

  async function share(trial, panel) {
    const output = panel.querySelector('[data-invite]');
    const publicPage = /^https?:$/.test(location.protocol);
    let invitation = text(trial.title);
    if (publicPage) {
      const url = new URL('https://kindwolf-labs.github.io/one-in-4-6-billion-playtest/');
      url.searchParams.set('challenge', trial.id);
      const target = best.get(trial.id);
      if (target) url.searchParams.set('beat', String(target));
      invitation = url.href;
    }
    const note = document.createElement('label');
    note.className = 'block text-xs text-cyan-200';
    note.textContent = publicPage ? toText('同题入口', 'Challenge link') :
      toText('离线邀请：好友在挑战列表中选择同一题目', 'Offline invitation: choose this same challenge in the list');
    const input = document.createElement('input');
    input.readOnly = true;
    input.className = 'block w-full rounded-lg bg-slate-900 p-2 text-sm text-white';
    input.value = invitation;
    note.appendChild(input);
    output.replaceChildren(note);
    try {
      await navigator.clipboard.writeText(invitation);
      window.playtestMetrics?.record('shareCopied');
      const success = document.createElement('span');
      success.textContent = toText('已复制', 'Copied');
      note.appendChild(success);
    } catch {
      input.focus(); input.select();
    }
  }

  function mount() {
    const lobby = elem('challengeLobby');
    if (!lobby) return;
    if (invited) elem('saveLobbyCard')?.after(lobby);
    ready = true;
    loadBest();
    elem('challengeLobby').addEventListener('change', event => {
      if (event.target.id === 'challengeSelect') {
        selectedByPlayer = getTrial(event.target.value);
        refresh();
        elem('challengeSelect').focus();
      }
    });
    elem('challengeLobby').addEventListener('click', event => {
      const op = event.target.closest('[data-trial]')?.dataset.trial;
      if (op === 'start') start(selected());
      if (op === 'share') share(selected(), elem('challengeLobby'));
    });
    elem('challengeEnding')?.addEventListener('click', event => {
      const op = event.target.closest('[data-trial]')?.dataset.trial;
      const trial = getTrial(state.activeLife?.challengeRun?.id);
      if (trial && op === 'again') start(trial);
      if (trial && op === 'share') share(trial, elem('challengeEnding'));
    });
    window.addEventListener('storage', event => {
      if (event.key === null || event.key.startsWith(prefix)) {
        best.clear(); loadBest(); refresh();
      }
    });
    new MutationObserver(refresh).observe(document.documentElement, {attributes:true, attributeFilter:['lang']});
    document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
    refresh();
    if (invited) {
      const navigation = performance.getEntriesByType('navigation')[0];
      if (!navigation || navigation.type === 'navigate') window.playtestMetrics?.record('inviteOpened');
    }
  }
  window.LifeChallenges = { observe, refresh };
  if (document.readyState === 'loading' || document.readyState === 'interactive') {
    document.addEventListener('DOMContentLoaded', mount, {once:true});
  } else { mount(); }
})();
