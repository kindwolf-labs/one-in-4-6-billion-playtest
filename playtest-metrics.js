// Optional, on-device playtest counts. Each open page writes its own bucket so two
// tabs cannot overwrite each other's events. Bucket IDs never leave storage.
(() => {
  'use strict';
  const prefix = 'oneIn46B_playtest_v1:';
  const preference = prefix + 'preference';
  const events = ['lifeStarted', 'lifeResumed', 'choiceMade', 'endingReached', 'nextGeneration',
    'challengeStarted', 'challengeCompleted', 'shareCopied', 'inviteOpened'];
  const eventCounts = () => Object.fromEntries(events.map(event => [event, 0]));
  const dayKey = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')].join('-');
  const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(4)), n => n.toString(16).padStart(8, '0')).join('');
  let pageId = '';
  let epoch = '';
  let enabled = false;
  let previousTick = null;
  let timer = null;
  let leftPage = false;
  let prunedDay = '';

  function refreshControls() {
    const checkbox = document.getElementById('metricsOptIn');
    if (checkbox) checkbox.checked = enabled;
    const downloadButton = document.getElementById('metricsDownload');
    const clearButton = document.getElementById('metricsClear');
    const hasReport = !!readPreference();
    if (downloadButton) downloadButton.disabled = !hasReport;
    if (clearButton) clearButton.disabled = !hasReport;
  }

  function cutoff() {
    const date = new Date();
    date.setDate(date.getDate() - 89);
    return dayKey(date);
  }

  function readPreference() {
    try {
      return JSON.parse(localStorage.getItem(preference));
    } catch {
      return null;
    }
  }

  function storageKeys() {
    return Array.from({length: localStorage.length}, (_, i) => localStorage.key(i))
      .filter(key => key?.startsWith(prefix) && key !== preference);
  }

  function stop() {
    if (timer !== null) clearInterval(timer);
    timer = null;
    enabled = false;
    previousTick = null;
    pageId = '';
  }

  function maintain() {
    const today = dayKey(new Date());
    if (today === prunedDay) return;
    const oldest = cutoff();
    for (const key of storageKeys()) {
      const date = key.slice(key.lastIndexOf(':') + 1);
      if (date < oldest) localStorage.removeItem(key);
    }
    prunedDay = today;
  }

  function sample(event, forceInactive = false) {
    if (!enabled) return;
    const pref = readPreference();
    if (!pref?.enabled || pref.epoch !== epoch) { stop(); return; }
    try {
      const now = Date.now();
      const tick = Math.round(performance.now());
      const changes = new Map();
      function day(date) {
        pageId ||= newId();
        const key = prefix + epoch + ':' + pageId + ':' + dayKey(date);
        if (!changes.has(key)) {
          changes.set(key, JSON.parse(localStorage.getItem(key)) || {foregroundMs: 0, events: eventCounts()});
        }
        return changes.get(key);
      }
      if (previousTick !== null) {
        // Elapsed time is monotonic. A wall-clock correction cannot create extra
        // play time. Split at actual local midnight, including on DST changes.
        let cursor = now - Math.max(0, tick - previousTick);
        while (cursor < now) {
          const date = new Date(cursor);
          const midnight = new Date(date);
          midnight.setHours(24, 0, 0, 0);
          const end = Math.min(now, midnight.getTime());
          day(date).foregroundMs += end - cursor;
          cursor = end;
        }
      }
      const visible = !forceInactive && !leftPage && !document.hidden && document.hasFocus();
      previousTick = visible ? tick : null;
      if (visible) {
        const current = day(new Date(now));
        if (events.includes(event)) current.events[event]++;
      }
      for (const [key, data] of changes) localStorage.setItem(key, JSON.stringify(data));
      maintain();
    } catch {
      // Denied storage, quota or privacy restrictions must never break play.
      stop();
      refreshControls();
    }
  }

  function sync() {
    const pref = readPreference();
    if (pref) {
      try { maintain(); } catch { stop(); return; }
    }
    if (!pref?.enabled || typeof pref.epoch !== 'string') { stop(); return; }
    if (enabled && epoch === pref.epoch) return;
    stop();
    epoch = pref.epoch;
    enabled = true;
    timer = setInterval(sample, 15000);
    sample();
  }

  function setEnabled(value) {
    if (typeof value !== 'boolean') return false;
    try {
      sample();
      const old = readPreference();
      localStorage.setItem(preference, JSON.stringify({enabled: value, epoch: old?.epoch || newId()}));
      sync();
      return enabled === value;
    } catch { stop(); return false; }
  }

  function clear() {
    stop();
    try {
      localStorage.removeItem(preference);
      for (const key of storageKeys()) localStorage.removeItem(key);
      prunedDay = '';
      refreshControls();
      return true;
    } catch { return false; }
  }

  function snapshot() {
    sample();
    const pref = readPreference();
    const days = {};
    const sessionsWith = eventCounts();
    const pages = new Set();
    const reached = new Map(events.map(name => [name, new Set()]));
    let storageReadable = true;
    try {
      const oldest = cutoff();
      if (pref) maintain();
      for (const key of storageKeys()) {
        if (!pref || !key.startsWith(prefix + pref.epoch + ':')) continue;
        const [, , page, date] = key.split(':');
        let data;
        try { data = JSON.parse(localStorage.getItem(key)); } catch { continue; }
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < oldest || !Number.isSafeInteger(data?.foregroundMs) || data.foregroundMs < 0) continue;
        pages.add(page);
        const daily = days[date] ??= {localPageSessions: 0, foregroundMs: 0, events: eventCounts()};
        daily.localPageSessions++;
        daily.foregroundMs += data.foregroundMs;
        for (const name of events) {
          const count = data.events?.[name];
          if (Number.isSafeInteger(count) && count > 0) {
            daily.events[name] += count;
            reached.get(name).add(page);
          }
        }
      }
    } catch { storageReadable = false; }
    for (const [name, seen] of reached) sessionsWith[name] = seen.size;
    return {schemaVersion: 1, scope: 'local_browser_only', enabled, storageReadable,
      windowDays: 90, pageSessions: pages.size, activeLocalDays: Object.keys(days).length, sessionsWith,
      days: Object.fromEntries(Object.entries(days).sort(([a], [b]) => a.localeCompare(b))),
      definitions: 'Opt-in measurement periods on a focused, visible page. Reloads count as new page sessions. sessionsWith counts each event once per page session in this reporting window. choiceMade counts manual stage choices. Foreground time includes idle time. This report contains no unique-player, platform DAU or cross-device retention statistics.'};
  }

  function download() {
    const report = snapshot();
    const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = '46b-local-playtest-' + dayKey(new Date()) + '.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  document.addEventListener('visibilitychange', () => sample());
  window.addEventListener('focus', () => sample());
  window.addEventListener('blur', () => sample(null, true));
  window.addEventListener('pagehide', () => { leftPage = true; sample(); });
  window.addEventListener('pageshow', () => { leftPage = false; sync(); sample(); });
  window.addEventListener('storage', e => {
    if (e.key === preference || e.key === null) { sync(); refreshControls(); }
  });
  function toggle(value) {
    const result = setEnabled(value);
    refreshControls();
    return result;
  }

  function bindControls() {
    document.getElementById('metricsOptIn')?.addEventListener('change', e => toggle(e.currentTarget.checked));
    document.getElementById('metricsDownload')?.addEventListener('click', download);
    document.getElementById('metricsClear')?.addEventListener('click', clear);
    refreshControls();
  }

  window.playtestMetrics = Object.freeze({isEnabled: () => enabled, setEnabled: toggle, clear, snapshot, download,
    record: event => { if (events.includes(event)) sample(event); }});
  sync();
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindControls, {once: true});
  else bindControls();
})();
