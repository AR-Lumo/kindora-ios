(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KindoraFeatures = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const CATEGORIES = ['creative', 'sensory', 'gentle_movement', 'kindness', 'reflection'];
  const FEELINGS = {
    Overstimulated: ['restless', 'noisy-brained', 'jumpy'],
    Drained: ['tired', 'bored', 'unmotivated', 'overloaded'],
    Frustrated: ['annoyed', 'left out', 'embarrassed', 'treated unfairly'],
    Foggy: ['confused', 'distracted', 'numb-ish'],
    Calm: ['peaceful', 'content', 'grateful'],
  };
  const WEATHER = { Calm: 'Clear skies', Foggy: 'Foggy', Drained: 'Partly cloudy', Overstimulated: 'Stormy', Frustrated: 'Stormy' };
  const WEATHER_ICON = { 'Clear skies': '☀', 'Partly cloudy': '⛅', Foggy: '🌫', Stormy: '⛈' };

  const QUESTS = [
    ['Tiny comic', 'Draw a three-panel comic about an object having a surprising day.', 'creative'],
    ['Shape hunt', 'Find five interesting shapes in this room and sketch them.', 'creative'],
    ['One-minute remix', 'Hum a tune, then change one part to make it your own.', 'creative'],
    ['Texture detective', 'Notice three textures nearby and describe each with one fun word.', 'sensory'],
    ['Window colours', 'Look through a window and count five different shades or colours.', 'sensory'],
    ['Sound layers', 'Close your eyes and notice the nearest, middle, and farthest sound.', 'sensory'],
    ['Desk stretch', 'Roll your shoulders, reach up gently, then shake out your hands.', 'gentle_movement'],
    ['Slow-motion reset', 'Walk slowly around the room once, noticing each step.', 'gentle_movement'],
    ['Wall reach', 'Stand by a wall and do three gentle side reaches. Stop if anything hurts.', 'gentle_movement'],
    ['Paper thank-you', 'Write a short thank-you note on paper for someone you know.', 'kindness'],
    ['Helpful surprise', 'Do one tiny helpful indoor task without needing praise.', 'kindness'],
    ['Kind thought', 'Write one kind sentence you would say to a friend who had your day.', 'kindness'],
    ['Three small wins', 'Write three tiny things you handled today, even imperfectly.', 'reflection'],
    ['Weather report', 'Describe your mood as weather, then add what might help it shift.', 'reflection'],
    ['Tomorrow note', 'Write one gentle reminder your tomorrow-self might need.', 'reflection'],
  ];

  function scrub(text) {
    return String(text || '')
      .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, '[email removed]')
      .replace(/(?:\+?\d[\s().-]*){7,15}/g, '[phone removed]')
      .replace(/\b(?:my name is|i am called|call me)\s+[A-Z][a-z]+\b/gi, '[name removed]');
  }

  function shareAnalysis(text) {
    const t = String(text || ''); const low = t.toLowerCase(); const tactics = [];
    const add = (name, short_phrase) => { if (!tactics.some((x) => x.name === name)) tactics.push({ name, short_phrase }); };
    if (/\b(urgent|immediately|right now|before it is deleted|last chance|act now)\b/i.test(t)) add('fake urgency', 'It pushes you to act before thinking.');
    if (/\b(scared|terrifying|danger|warning|you will regret|bad luck)\b/i.test(t)) add('fear', 'It may use fear to make sharing feel necessary.');
    if (/\b(doctors?|scientists?|government|police)\b.*\b(say|confirm|hide|don.t want you to know)\b/i.test(t)) add('fake authority', 'It borrows authority without a clear source.');
    if (/\b(everyone|viral|all your friends)\b.*\b(shar|send|forward)/i.test(t)) add('everyone is sharing', 'Popularity is used as proof.');
    if (/\b(free|guaranteed|100%|win|miracle|secret trick)\b/i.test(t)) add('too-good-to-be-true', 'The promise may be designed to stop careful checking.');
    if (/\b(shocking|heartbreaking|unbelievable|you won.t believe)\b/i.test(t)) add('emotional bait', 'Strong feelings may be used to earn a quick reaction.');
    if (!/https?:\/\/|source:|according to/i.test(t) || /doctors? don.?t want you to know/i.test(low)) add('hidden source', 'It is hard to see who made the claim.');
    if (/[A-Z]{8,}/.test(t) || /forward (?:this )?to \d+ (?:people|friends)/i.test(t)) add('fake urgency', 'Capital letters or forwarding demands create pressure.');
    return {
      tactics: tactics.slice(0, 4),
      questions: ['Who made this?', 'Can I find it somewhere trustworthy?', 'Why do they want me to share it?'],
      summary: tactics.length ? 'This message has persuasion signals worth pausing on. That does not prove it is true or false.' : 'No strong pressure signal stood out, but it is still smart to check the source before sharing.',
    };
  }

  function emotionScores(text, selected) {
    const t = String(text || '').toLowerCase();
    const scores = { Calm: .12, Foggy: .12, Drained: .12, Overstimulated: .12, Frustrated: .12 };
    const rules = {
      Calm: /calm|fine|peace|good|content|grateful|relaxed/,
      Foggy: /confus|fog|distract|blank|numb|unsure/,
      Drained: /tired|exhaust|drain|bored|no energy|overload/,
      Overstimulated: /noisy|too much|jumpy|restless|overstim|crowd/,
      Frustrated: /angry|annoy|frustrat|unfair|embarrass|left out/,
    };
    Object.entries(rules).forEach(([k, re]) => { if (re.test(t)) scores[k] += .65; });
    if (selected && scores[selected] != null) scores[selected] += .35;
    const total = Object.values(scores).reduce((a, b) => a + b, 0);
    return Object.entries(scores).map(([label, value]) => ({ label, score: value / total })).sort((a, b) => b.score - a.score);
  }

  function betaSample(alpha, beta) {
    const gamma = (shape) => {
      if (shape < 1) return gamma(shape + 1) * Math.pow(Math.random(), 1 / shape);
      const d = shape - 1 / 3, c = 1 / Math.sqrt(9 * d);
      for (;;) { let x, v; do { const u1 = Math.random() || 1e-9, u2 = Math.random(); x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2); v = 1 + c * x; } while (v <= 0); v *= v * v; const u = Math.random(); if (u < 1 - .0331 * x ** 4 || Math.log(u) < .5 * x * x + d * (1 - v + Math.log(v))) return d * v; }
    };
    const x = gamma(alpha), y = gamma(beta); return x / (x + y);
  }
  function learnerState(state, mood) {
    state[mood] ||= {}; CATEGORIES.forEach((c) => { state[mood][c] ||= { alpha: 1, beta: 1 }; }); return state[mood];
  }
  function chooseCategory(state, mood, recent) {
    const row = learnerState(state, mood); let allowed = [...CATEGORIES];
    if (recent.length >= 2 && recent.at(-1) === recent.at(-2)) allowed = allowed.filter((c) => c !== recent.at(-1));
    if (mood === 'Calm' && !allowed.includes('kindness')) allowed.push('kindness');
    return allowed.map((c) => [c, betaSample(row[c].alpha, row[c].beta)]).sort((a, b) => b[1] - a[1])[0][0];
  }
  function learnerUpdate(state, mood, category, action) {
    const row = learnerState(state, mood); if (action === 'done') row[category].alpha++; else if (action === 'swap') row[category].beta++;
  }
  function whyQuest(state, mood, category) {
    const r = learnerState(state, mood)[category], done = r.alpha - 1;
    return done ? `You finished ${done} ${category.replace('_', ' ')} quest${done === 1 ? '' : 's'} when ${mood.toLowerCase()}, so I picked another one.` : 'Trying something new to learn what fits you.';
  }
  function questFor(category, index) { const q = QUESTS.filter((x) => x[2] === category); return q[index % q.length]; }
  function demoWeek() {
    const moods = ['Calm', 'Drained', 'Foggy', 'Calm', 'Frustrated', 'Overstimulated', 'Calm'];
    return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => ({ day, mood: moods[i], weather: WEATHER[moods[i]], icon: WEATHER_ICON[WEATHER[moods[i]]] }));
  }

  const STUDY = {
    photosynthesis: { explanation: 'Plants use light energy to turn water and carbon dioxide into sugar for energy. Oxygen is released along the way.', key_points: ['Light supplies energy', 'Leaves take in carbon dioxide', 'The plant makes sugar and releases oxygen'], analogy: 'It is like a tiny solar-powered kitchen inside a leaf.' },
    fractions: { explanation: 'A fraction shows equal parts of one whole. The bottom number says how many equal parts exist; the top says how many you have.', key_points: ['Parts must be equal', 'Denominator means total equal parts', 'Numerator means chosen parts'], analogy: 'Think of sharing a pizza into equal slices.' },
    'water cycle': { explanation: 'Water moves in a repeating loop: it evaporates, cools into clouds, falls as precipitation, and collects again.', key_points: ['Heat causes evaporation', 'Cooling causes condensation', 'Rain or snow returns water'], analogy: 'It is Earth reusing the same water in a giant loop.' },
  };
  function fallbackStudy(topic) {
    const key = Object.keys(STUDY).find((k) => String(topic).toLowerCase().includes(k));
    return key ? STUDY[key] : { explanation: `${topic || 'This topic'} can be understood by splitting it into a definition, one example, and a reason it matters.`, key_points: ['Start with the main idea', 'Connect it to an example', 'Check the idea in a textbook'], analogy: 'It is like building with three blocks: idea, example, and check.' };
  }
  function validProgress(x) {
    return !!x && Object.keys(x).every((k) => ['points', 'breaks', 'quizzes'].includes(k)) && Number.isInteger(x.points) && x.points >= 0 && x.points <= 10000 && Number.isInteger(x.breaks) && x.breaks >= 0 && x.breaks <= 1000 && Number.isInteger(x.quizzes) && x.quizzes >= 0 && x.quizzes <= 1000;
  }
  function level(points) { return points < 30 ? 'Dusk' : points < 80 ? 'Twilight' : 'Aurora'; }
  function quizCard(q) { return 'KINDORA_QUIZ_V1\n' + JSON.stringify(q); }
  function parseQuizCard(text) {
    const raw = String(text || ''); if (!/^KINDORA_QUIZ_V1\n/.test(raw) || raw.length > 12000) return null;
    try { const q = JSON.parse(raw.split('\n').slice(1).join('\n')); if (!Array.isArray(q) || q.length !== 3) return null; if (!q.every((x) => typeof x.question === 'string' && x.question.length <= 300 && Array.isArray(x.options) && x.options.length === 4 && x.options.every((o) => typeof o === 'string' && o.length <= 160) && Number.isInteger(x.answer) && x.answer >= 0 && x.answer < 4 && typeof x.explanation === 'string' && x.explanation.length <= 300)) return null; return q; } catch { return null; }
  }

  return { CATEGORIES, FEELINGS, WEATHER, WEATHER_ICON, QUESTS, scrub, shareAnalysis, emotionScores, learnerState, chooseCategory, learnerUpdate, whyQuest, questFor, demoWeek, fallbackStudy, validProgress, level, quizCard, parseQuizCard };
});
