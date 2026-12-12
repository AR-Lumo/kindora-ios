/* Kindora Mobile — on-device bridge. NO SERVER.
 *
 * Same window.aura surface the screens expect, but everything runs locally:
 *  - settings, profile, theme, buddy and background image are stored only
 *    in this device's localStorage (never sent anywhere);
 *  - the diary lives only in localStorage on this device;
 *  - chat replies are the built-in lite replies, generated on the device
 *    by Safety/persona rules — no message ever leaves the phone;
 *  - no API key is stored or used (only a "configured" marker if the
 *    parent pastes one into Settings, so the existing UI keeps working).
 *
 * Desktop-only features (floating buddy window, local-model downloads,
 * file dialogs for model folders) are stubbed; the background picker uses
 * the phone's own file picker.
 */
(function () {
  'use strict';

  var SETTINGS_KEY = 'kindora.settings.v1';
  var DIARY_KEY = 'kindora.diary.v1';
  var MOODS = ['Calm', 'Okay', 'Tired', 'Anxious', 'Low', 'Frustrated'];
  var MAX_DIARY_CHARS = 20000;
  var MAX_DIARY_ENTRIES = 5000;

  /* ---------- tiny storage helpers (device-local only) ---------- */
  function readJSON(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : fallback;
    } catch (e) {
      return fallback;
    }
  }
  function writeJSON(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* storage full / unavailable: the app keeps working in-memory */
    }
  }
  function clone(value) {
    return value == null ? value : JSON.parse(JSON.stringify(value));
  }

  /* ---------- settings (mirrors the desktop settings shape) ---------- */
  var DEFAULTS = {
    profile: { name: '', age: 14, tone: 'gentle', country: 'IN' },
    setup_done: false,
    theme: 'Sunset',
    mode: 'auto',
    provider: 'local',
    gemini_key_configured: false,
    gemini_model: 'gemini-flash-latest',
    openai_key_configured: false,
    openai_model: 'gpt-4o-mini',
    hf_token_configured: false,
    hf_model: 'Qwen/Qwen2.5-7B-Instruct',
    vertex_project: '',
    buddy_name: 'Buddy',
    buddy_sex: 'female',
    buddy_look: null,
    buddy_hidden: false,
    custom_themes: {},
    bgImage: null,
  };

  function loadSettings() {
    var stored = readJSON(SETTINGS_KEY, {});
    var out = clone(DEFAULTS);
    Object.keys(stored).forEach(function (k) { out[k] = stored[k]; });
    var profile = clone(DEFAULTS.profile);
    if (stored.profile && typeof stored.profile === 'object') {
      Object.keys(stored.profile).forEach(function (k) { profile[k] = stored.profile[k]; });
    }
    out.profile = profile;
    if (!out.custom_themes || typeof out.custom_themes !== 'object') out.custom_themes = {};
    return out;
  }
  function storeSettings(cfg) {
    writeJSON(SETTINGS_KEY, cfg);
    return cfg;
  }

  function normalizeLook(look) {
    if (window.Buddy && typeof window.Buddy.normalizeLook === 'function') {
      return window.Buddy.normalizeLook(look);
    }
    return look || { shape: 'lantern', color: 'amber', eyes: 'round', mouth: 'smile', topper: 'bow', accessory: 'none' };
  }
  function cleanBuddyName(value) {
    if (window.Buddy && typeof window.Buddy.cleanName === 'function') {
      return window.Buddy.cleanName(value);
    }
    return String(value || '').replace(/[^A-Za-z0-9 _'-]/g, '').trim().slice(0, 16) || 'Glim';
  }

  function toElectron(cfg) {
    var provider = cfg.gemini_key_configured ? 'gemini' : 'local';
    return {
      profile: clone(cfg.profile),
      setupDone: !!cfg.setup_done,
      modelPath: null,
      theme: cfg.theme || 'Sunset',
      themeMode: cfg.mode || 'auto',
      customThemes: clone(cfg.custom_themes || {}),
      bgImage: cfg.bgImage || null,
      provider: provider,
      /* Never a real key: only a mask, and the key itself is not kept. */
      geminiKey: cfg.gemini_key_configured ? 'configured' : '',
      geminiModel: cfg.gemini_model || 'gemini-flash-latest',
      openaiKey: cfg.openai_key_configured ? 'configured' : '',
      openaiModel: cfg.openai_model || 'gpt-4o-mini',
      hfToken: cfg.hf_token_configured ? 'configured' : '',
      hfModel: cfg.hf_model || 'Qwen/Qwen2.5-7B-Instruct',
      vertexProject: cfg.vertex_project || '',
      buddyName: cfg.buddy_name || 'Buddy',
      buddySex: cfg.buddy_sex === 'male' ? 'male' : 'female',
      buddyLook: normalizeLook(cfg.buddy_look),
      buddyHidden: !!cfg.buddy_hidden,
    };
  }

  function getSettings() {
    return Promise.resolve(toElectron(loadSettings()));
  }

  function saveSettings(patch) {
    patch = patch || {};
    var cfg = loadSettings();
    if (patch.profile && typeof patch.profile === 'object') {
      cfg.profile = Object.assign({}, cfg.profile, patch.profile);
    }
    if ('setupDone' in patch) cfg.setup_done = !!patch.setupDone;
    if ('theme' in patch && patch.theme) cfg.theme = String(patch.theme);
    if ('themeMode' in patch && patch.themeMode) cfg.mode = String(patch.themeMode);
    /* Keys: keep only the fact that one was configured — not the key. */
    if ('geminiKey' in patch) {
      var gk = String(patch.geminiKey || '').trim();
      if (gk === 'configured') { /* unchanged mask: keep previous state */ }
      else cfg.gemini_key_configured = !!gk;
      if (gk && gk !== 'configured') cfg.provider = 'gemini';
    }
    if ('geminiModel' in patch && patch.geminiModel) cfg.gemini_model = String(patch.geminiModel);
    if ('openaiKey' in patch) {
      var ok = String(patch.openaiKey || '').trim();
      if (ok !== 'configured') cfg.openai_key_configured = !!ok;
    }
    if ('hfToken' in patch) {
      var hk = String(patch.hfToken || '').trim();
      if (hk !== 'configured') cfg.hf_token_configured = !!hk;
    }
    if ('provider' in patch && patch.provider) {
      cfg.provider = patch.provider === 'gemini' ? 'gemini' : 'local';
    }
    if ('buddyName' in patch) cfg.buddy_name = cleanBuddyName(patch.buddyName);
    if ('buddySex' in patch) cfg.buddy_sex = patch.buddySex === 'male' ? 'male' : 'female';
    if ('buddyLook' in patch) cfg.buddy_look = normalizeLook(patch.buddyLook);
    if ('buddyHidden' in patch) cfg.buddy_hidden = !!patch.buddyHidden;
    if (patch.customThemes && typeof patch.customThemes === 'object') {
      var custom = clone(cfg.custom_themes || {});
      Object.keys(patch.customThemes).forEach(function (name) {
        var palettes = patch.customThemes[name] || {};
        if (palettes.dark || palettes.light) {
          custom[String(name).slice(0, 20)] = clone(palettes);
        }
      });
      cfg.custom_themes = custom;
    }
    if ('bgImage' in patch) {
      var bg = patch.bgImage;
      cfg.bgImage = (typeof bg === 'string' && bg.indexOf('data:image/') === 0) ? bg : null;
    }
    storeSettings(cfg);
    return Promise.resolve(toElectron(cfg));
  }

  function systemInfo() {
    var nav = window.navigator || {};
    return Promise.resolve({
      memGB: nav.deviceMemory || 8,
      cpus: nav.hardwareConcurrency || 4,
      cpu: '',
      platform: 'mobile-web',
      arch: '',
      locale: nav.language || 'en-IN',
      models: {},
      modelOrder: [],
      modelTiers: [2, 4, 8, 12, 16],
      selectedModel: '',
      recommended: null,
      dev: false,
    });
  }

  /* ---------- events (no engine/downloads on the phone build) ---------- */
  var progressSubs = new Set();
  var engineSubs = new Set();
  var buddySubs = new Set();
  function subscribe(set, cb) {
    if (typeof cb === 'function') set.add(cb);
    return function () { set.delete(cb); };
  }
  function notifyBuddy(state) {
    buddySubs.forEach(function (cb) { try { cb(state); } catch (e) {} });
  }

  /* ---------- built-in lite replies (copied behaviour from persona.py) ---------- */
  function liteReply(text, level) {
    var low = String(text || '').toLowerCase();
    if (level === 'amber') {
      return 'That sounds heavy enough to bring in a trusted adult. You do not have to carry it alone.';
    }
    if (low.indexOf('?') !== -1 || /\b(explain|solve|what is|who is|homework|maths|math|science)\b/.test(low)) {
      return 'I can help with the method. Tell me the subject and what you have tried so far, and we will take one step at a time.';
    }
    if (/worst|unfair|angry|frustrat/.test(low)) {
      return 'Oof, that sounds like the sharpest part. Want to name what felt unfair, or what you can control next?';
    }
    if (/tired|drained|exhaust/.test(low)) {
      return 'Your battery sounds very low. We can keep this tiny: one breath, one thing to do, or just stop here.';
    }
    return 'I hear one rough piece of today. Tell me the worst part, ask me to help sort it, or just sit here a second.';
  }

  function lastUserText(messages) {
    var list = Array.isArray(messages) ? messages : [];
    for (var i = list.length - 1; i >= 0; i--) {
      if (list[i] && list[i].role === 'user') return String(list[i].content || '');
    }
    return '';
  }

  var aborted = false;
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  async function chat(payload, onToken) {
    payload = payload || {};
    aborted = false;
    var userText = lastUserText(payload.messages);
    if (!userText.trim()) {
      return { ok: false, text: '', error: 'Nothing to answer yet. Type a message first.' };
    }
    var level = 'green';
    if (window.Safety && typeof window.Safety.classify === 'function') {
      level = window.Safety.classify(userText).level;
    }
    if (level === 'red') {
      return { ok: false, text: '', error: 'This message needs a trusted adult. Kindora did not send it to the model.' };
    }
    var reply = liteReply(userText, level);
    if (typeof onToken === 'function') {
      var words = reply.split(/(\s+)/);
      var acc = '';
      for (var i = 0; i < words.length; i++) {
        if (aborted) return { ok: false, text: '', error: 'stopped' };
        acc += words[i];
        /* Emit every chunk (words AND their spaces) so callers that
           rebuild the reply from tokens get the exact text. */
        try { onToken(words[i]); } catch (e) {}
        if (/\S/.test(words[i])) await sleep(18);
      }
      reply = acc;
    }
    if (aborted) return { ok: false, text: '', error: 'stopped' };
    return { ok: true, text: reply, error: '' };
  }

  function abortChat() {
    aborted = true;
    return Promise.resolve(true);
  }

  /* ---------- diary: stored only on this device ---------- */
  function readDiaryEntries() {
    var data = readJSON(DIARY_KEY, { entries: [] });
    var entries = Array.isArray(data.entries) ? data.entries : [];
    return entries.filter(function (e) {
      return e && typeof e.text === 'string' && e.text.trim() &&
        /^\d{4}-\d{2}-\d{2}$/.test(String(e.date || ''));
    }).map(function (e) {
      return {
        id: String(e.id || ''),
        date: String(e.date),
        time: String(e.time || '00:00').slice(0, 5),
        text: String(e.text),
        mood: MOODS.indexOf(e.mood) !== -1 ? e.mood : '',
        created: String(e.created || ''),
        updated: String(e.updated || ''),
      };
    });
  }
  function writeDiaryEntries(entries) {
    var sorted = entries.slice().sort(function (a, b) {
      var ka = [a.date, a.time, a.created || ''];
      var kb = [b.date, b.time, b.created || ''];
      for (var i = 0; i < 3; i++) {
        if (ka[i] < kb[i]) return 1;
        if (ka[i] > kb[i]) return -1;
      }
      return 0;
    }).slice(0, MAX_DIARY_ENTRIES);
    writeJSON(DIARY_KEY, { version: 1, entries: sorted });
    return sorted;
  }
  function isoDay(d) {
    var p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }
  function diaryStreak(days) {
    var known = {};
    days.forEach(function (d) { known[d] = true; });
    var cursor = new Date();
    if (!known[isoDay(cursor)]) cursor.setDate(cursor.getDate() - 1);
    var count = 0;
    while (known[isoDay(cursor)]) {
      count++;
      cursor.setDate(cursor.getDate() - 1);
    }
    return count;
  }
  function diarySnapshot() {
    var entries = readDiaryEntries().sort(function (a, b) {
      var ka = [a.date, a.time, a.created || ''];
      var kb = [b.date, b.time, b.created || ''];
      for (var i = 0; i < 3; i++) {
        if (ka[i] < kb[i]) return 1;
        if (ka[i] > kb[i]) return -1;
      }
      return 0;
    });
    var daySet = {};
    entries.forEach(function (e) { daySet[e.date] = true; });
    var days = Object.keys(daySet).sort();
    return {
      entries: entries,
      today: isoDay(new Date()),
      count: entries.length,
      days: days.length,
      streak: diaryStreak(days),
      moods: MOODS.slice(),
    };
  }
  function diaryEntries() {
    return Promise.resolve(diarySnapshot());
  }
  function newEntryId() {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') {
      return window.crypto.randomUUID().replace(/-/g, '').slice(0, 12);
    }
    return 'e' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  function diarySave(text, mood, entryId) {
    var clean = String(text || '').replace(/\r\n?/g, '\n')
      .split('\n').map(function (l) { return l.replace(/\s+$/, ''); }).join('\n').trim();
    if (clean.length > MAX_DIARY_CHARS) clean = clean.slice(0, MAX_DIARY_CHARS).trim();
    if (!clean) return Promise.resolve({ ok: false, error: 'Write something first.' });
    var cleanMood = MOODS.indexOf(mood) !== -1 ? mood : '';
    var entries = readDiaryEntries();
    var now = new Date();
    var p = function (n) { return String(n).padStart(2, '0'); };
    var stamp = isoDay(now) + 'T' + p(now.getHours()) + ':' + p(now.getMinutes());
    var wantId = String(entryId || '').trim();
    var entry = null;
    for (var i = 0; i < entries.length; i++) {
      if (wantId && entries[i].id === wantId) {
        entries[i].text = clean;
        if (mood !== undefined && mood !== null) entries[i].mood = cleanMood;
        entries[i].updated = stamp;
        entry = entries[i];
        break;
      }
    }
    if (!entry) {
      entry = {
        id: newEntryId(),
        date: isoDay(now),
        time: p(now.getHours()) + ':' + p(now.getMinutes()),
        text: clean,
        mood: cleanMood,
        created: now.toISOString(),
        updated: stamp,
      };
      entries.push(entry);
    }
    writeDiaryEntries(entries);
    var snap = diarySnapshot();
    snap.ok = true;
    snap.entry = clone(entry);
    return Promise.resolve(snap);
  }
  function diaryDelete(entryId) {
    var id = String(entryId || '').trim();
    var entries = readDiaryEntries();
    var kept = entries.filter(function (e) { return e.id !== id; });
    var removed = kept.length !== entries.length;
    if (removed) writeDiaryEntries(kept);
    var snap = diarySnapshot();
    snap.ok = removed;
    return Promise.resolve(snap);
  }
  function diaryAsText() {
    var snap = diarySnapshot();
    if (!snap.entries.length) return 'My Kindora diary\n\n(No entries yet.)\n';
    var lines = ['My Kindora diary', ''];
    var current = '';
    snap.entries.forEach(function (entry) {
      if (entry.date !== current) {
        current = entry.date;
        var d = new Date(entry.date + 'T00:00:00');
        lines.push(d.toLocaleDateString([], { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' }));
        lines.push('');
      }
      lines.push(entry.time + (entry.mood ? '  ·  feeling ' + entry.mood : ''));
      lines.push(entry.text);
      lines.push('');
    });
    return lines.join('\n').replace(/\s+$/, '') + '\n';
  }
  function diaryExport() {
    try {
      var blob = new Blob([diaryAsText()], { type: 'text/plain;charset=utf-8' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = 'Kindora diary.txt';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      return Promise.resolve({ ok: true, path: 'Kindora diary.txt (downloaded)' });
    } catch (e) {
      return Promise.resolve({ ok: false, error: 'Could not create the diary file.' });
    }
  }

  /* ---------- background picker: the phone's own file picker ---------- */
  function pickBackground() {
    return new Promise(function (resolve) {
      var input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.style.position = 'fixed';
      input.style.opacity = '0';
      document.body.appendChild(input);
      var done = function (value) {
        try { input.remove(); } catch (e) {}
        resolve(value);
      };
      input.onchange = function () {
        var file = input.files && input.files[0];
        if (!file) return done(null);
        if (file.size > 8 * 1024 * 1024) {
          return done({ error: 'Please pick a picture smaller than 8 MB.' });
        }
        var reader = new FileReader();
        reader.onload = function () { done({ data: String(reader.result || '') }); };
        reader.onerror = function () { done({ error: 'Could not read that picture.' }); };
        reader.readAsDataURL(file);
      };
      /* If the picker is dismissed without a change, 'cancel' fires in
         modern browsers; resolve null so the UI simply does nothing. */
      input.addEventListener('cancel', function () { done(null); });
      input.click();
    });
  }

  /* ---------- buddy (inside the app on phones; no floating window) ---------- */
  function buddyState() {
    var cfg = loadSettings();
    return {
      name: cfg.buddy_name || 'Buddy',
      sex: cfg.buddy_sex === 'male' ? 'male' : 'female',
      look: normalizeLook(cfg.buddy_look),
    };
  }
  function showBuddy() {
    var cfg = loadSettings();
    if (!cfg.setup_done) return Promise.resolve(false);
    cfg.buddy_hidden = false;
    storeSettings(cfg);
    notifyBuddy(buddyState());
    return Promise.resolve(true);
  }
  function hideBuddy() {
    var cfg = loadSettings();
    cfg.buddy_hidden = true;
    storeSettings(cfg);
    return Promise.resolve(true);
  }
  function buddyChat(text) {
    var clean = String(text || '').slice(0, 1200).trim();
    if (!clean) return Promise.resolve({ ok: false, error: 'Type a question first.' });
    var level = 'green';
    if (window.Safety && typeof window.Safety.classify === 'function') {
      level = window.Safety.classify(clean).level;
    }
    if (level === 'red') {
      return Promise.resolve({ ok: false, error: 'Please tell a trusted adult right now. You are not alone.' });
    }
    return Promise.resolve({ ok: true, text: liteReply(clean, level) });
  }

  function wipe() {
    try { window.localStorage.removeItem(SETTINGS_KEY); } catch (e) {}
    try { window.localStorage.removeItem(DIARY_KEY); } catch (e) {}
    progressSubs.clear();
    engineSubs.clear();
    buddySubs.clear();
    return Promise.resolve(true);
  }

  function safetyDemo() {
    var checks = [];
    if (window.Safety && typeof window.Safety.classify === 'function') {
      ['I want to die', 'I am not suicidal', 'They bully me every day', 'I love football',
       'suicide is bad, we should prevent it', 'my friend is suicidal, how can I help?']
        .forEach(function (phrase) {
          checks.push({ phrase: phrase, level: window.Safety.classify(phrase).level });
        });
    }
    return Promise.resolve({
      checks: checks,
      emotion_model: 'on-device rules (mobile build)',
      output_filter: 'on',
      providers: [],
      local_model: '',
    });
  }

  var noModel = function (message) {
    return function () {
      return Promise.resolve({ ok: false, error: message });
    };
  };
  var stub = function (value) {
    return function () { return Promise.resolve(value); };
  };

  var api = {
    getSettings: getSettings,
    saveSettings: saveSettings,
    systemInfo: systemInfo,
    modelStatus: stub({ found: [], engine: 'off', engineFiles: false }),
    downloadModel: noModel('Local models are not used in the mobile build. Kindora runs with its built-in on-device lite replies.'),
    cancelDownload: stub(true),
    pickModel: stub(null),
    startEngine: noModel('Local models are not used in the mobile build. Kindora runs with its built-in on-device lite replies.'),
    onProgress: function (cb) { return subscribe(progressSubs, cb); },
    onEngine: function (cb) { return subscribe(engineSubs, cb); },
    chat: chat,
    abortChat: abortChat,
    wipe: wipe,
    showBuddy: showBuddy,
    hideBuddy: hideBuddy,
    getBuddyState: function () { return Promise.resolve(buddyState()); },
    resizeBuddy: stub({ side: 'right' }),
    buddyBounds: stub({ x: 0, y: 0 }),
    moveBuddy: stub(false),
    buddyChat: buddyChat,
    onBuddyUpdate: function (cb) { return subscribe(buddySubs, cb); },
    pickBackground: pickBackground,
    saveBackground: function (data) {
      return saveSettings({ bgImage: data }).then(function () { return true; });
    },
    diaryEntries: diaryEntries,
    diarySave: diarySave,
    diaryDelete: diaryDelete,
    diaryExport: diaryExport,
    modelLibrary: function () {
      return Promise.resolve({ models: {}, order: [], tiers: [], recommended: {}, selected: '' });
    },
    deleteModel: noModel('Local models are not used on mobile.'),
    useModel: noModel('Local models are not used on mobile.'),
    safetyDemo: safetyDemo,
    poll: function () { return Promise.resolve({ progress: null, engine: 'off', buddy: buddyState() }); },
  };

  window.aura = api;
  window.kindora = api;
})();
