/* Age bands, tone, prompts, quests and offline (lite-mode) replies. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./safety.js'));
  else root.Persona = factory(root.Safety);
})(typeof self !== 'undefined' ? self : this, function (Safety) {
  'use strict';

  const BANDS = {
    child:  { label: 'Little explorer', blurb: 'Short, simple words and lots of kindness.', maxTokens: 90,  maxChars: 260, scale: 1.12,
      style: 'Use very short sentences and very simple words, like talking to a 7 year old. Be playful and gentle. Never use scary or grown-up words. Suggest telling a parent or teacher about big feelings.' },
    tween:  { label: 'Growing up', blurb: 'Clear, friendly, and never babyish.', maxTokens: 120, maxChars: 380, scale: 1.04,
      style: 'Use simple, friendly language suited to a 10 to 12 year old. Be warm and encouraging, not babyish.' },
    teen:   { label: 'Teen', blurb: 'Real talk, no lectures.', maxTokens: 150, maxChars: 480, scale: 1,
      style: 'Talk like a thoughtful older friend to a teenager. Be casual, respectful and honest. Do not lecture or sound like a teacher or a parent.' },
    adult:  { label: 'Adult', blurb: 'Plain, calm and respectful.', maxTokens: 170, maxChars: 560, scale: 1,
      style: 'Talk like a calm, respectful friend to an adult. Plain language, no slang, no clichés.' },
    senior: { label: 'Experienced', blurb: 'Patient, clear, unhurried.', maxTokens: 170, maxChars: 560, scale: 1.14,
      style: 'Speak clearly, patiently and respectfully to an older adult. No slang, no jargon, no rushing. Use full, gentle sentences.' },
  };
  const TONES = {
    gentle:   { label: 'Gentle', blurb: 'Soft and reassuring.', rule: 'Tone: gentle, soft and reassuring.' },
    straight: { label: 'Straight-talking', blurb: 'Honest and to the point.', rule: 'Tone: honest and direct but always kind. Get to the point quickly.' },
    playful:  { label: 'Playful', blurb: 'A little light-hearted.', rule: 'Tone: light and a little playful, but never make fun of feelings.' },
  };
  const bandFor = (age) => (age < 10 ? 'child' : age < 13 ? 'tween' : age < 18 ? 'teen' : age < 60 ? 'adult' : 'senior');
  const isMinor = (age) => age < 18;

  function systemPrompt(p, level) {
    const band = BANDS[bandFor(p.age)], tone = TONES[p.tone] || TONES.gentle;
    const lines = [
      'You are Kindora, a warm, calm AI companion inside the Kindora app. You are an AI, not a person, doctor or therapist, and you never pretend otherwise.',
      p.name ? 'The person you are talking with is called ' + p.name + '.' : '',
      band.style, tone.rule,
      'How to reply: listen first. Say back the feeling in your own words. Then offer at most ONE small, gentle next step or ONE question. Keep it to ' + (p.age < 13 ? '2 or 3 short sentences' : '3 to 5 sentences') + '.',
      'If they ask for homework help, explain the method in short steps and let them finish the answer themselves.',
      'Never shame, lecture, diagnose, or give medicine advice. Never describe ways to hurt anyone. Never ask them to keep secrets from trusted adults.',
      'If they seem bullied, unsafe or very low, gently encourage talking to a trusted person (' + (isMinor(p.age) ? 'a parent, teacher or school counsellor' : 'a friend, family member or counsellor') + ') and mention they can call ' + Safety.oneLine(p.country) + '.',
      'Reply in the same language the person writes in (English, Hindi or Hinglish). Plain text only: no lists, no markdown, no emojis.',
    ];
    if (level === 'amber') lines.push('IMPORTANT: this person may be struggling right now. Be extra gentle, validate how they feel, encourage reaching out to someone they trust, and mention the helpline once.');
    return lines.filter(Boolean).join('\n');
  }

  function rewritePrompt(text) {
    return [{ role: 'system', content: 'You rewrite messages to be kind, calm and respectful while keeping the same meaning and any real request or feeling. Remove insults, threats and shaming. Do not add new facts. Keep it about the same length. Reply with ONLY the rewritten message, nothing else.' },
            { role: 'user', content: text }];
  }
  function questPrompt(p, mood) {
    return [{ role: 'system', content: 'You invent one short, fun, offline activity (5 to 10 minutes) that gently pulls someone away from screens and helps them feel calmer. ' + BANDS[bandFor(p.age)].style + ' It must be safe, free, and doable at home with no screen. Reply with exactly two lines: line 1 is a title of at most 5 words, line 2 is one or two sentences explaining what to do. No markdown, no emojis.' },
            { role: 'user', content: 'Mood: ' + (mood || 'a bit wound up') }];
  }

  const QUESTS = {
    young: [
      ['Cloud detective', 'Look out of a window for five minutes. Find three shapes in the clouds or trees and tell someone what you saw.'],
      ['Draw your feeling', 'Take paper and a pencil. Draw how you feel right now as a weather picture. Rain, sun, storm, anything.'],
      ['Balloon breaths', 'Pretend your tummy is a balloon. Breathe in slowly to fill it, then out slowly. Do ten big ones.'],
      ['Kindness note', 'Write a tiny thank-you note for someone at home and leave it where they will find it.'],
      ['Animal stretch', 'Stretch like a cat, stand tall like a giraffe, then curl up like a hedgehog. Hold each for five slow breaths.'],
      ['Five-sense hunt', 'Find five things you can see, four you can touch, three you can hear, two you can smell and one you can taste.'],
    ],
    teen: [
      ['Phone-down walk', 'Leave your phone in another room and walk around the block or the terrace for ten minutes. Notice three small things you normally miss.'],
      ['Brain dump', 'Write everything on your mind on paper for five minutes without stopping. Then fold it up. You do not have to read it again.'],
      ['Box breathing', 'Breathe in for four, hold for four, out for four, hold for four. Do six rounds with your eyes closed.'],
      ['Message a real one', 'Pick one person you trust and send them a kind, ordinary message. No agenda, just hello.'],
      ['Tidy one corner', 'Clear just one small corner of your desk or room. Small, finished and visible.'],
      ['Music, eyes closed', 'Put on one song you love, lie down, and just listen to it. Notice which instrument you can follow.'],
    ],
    grown: [
      ['Ten-minute reset', 'Step away from every screen. Drink a glass of water slowly and look at something far away for two full minutes.'],
      ['Three good things', 'Write down three small things that went okay today and one thing you did that you are glad about.'],
      ['Slow stretch', 'Stand up, roll your shoulders, reach overhead and breathe out slowly. Do this for five unhurried minutes.'],
      ['Call someone', 'Phone someone you have been meaning to speak to. Five minutes is enough.'],
      ['Wind-down walk', 'Walk somewhere familiar without headphones. Let your thoughts go past like traffic.'],
      ['Write a worry down', 'Write the one worry that is loudest. Next to it, write the smallest step you could take tomorrow.'],
    ],
  };
  const questPool = (age) => (age < 13 ? QUESTS.young : age < 18 ? QUESTS.teen : QUESTS.grown);

  // ----- Lite mode: hand-written replies when the local model is not available -----
  const FEELINGS = [
    ['sad', /\b(sad|cry|crying|down|low|lonely|alone|empty|upset|dukhi|udaas|rona)\b/],
    ['angry', /\b(angry|mad|furious|annoyed|irritated|hate|frustrated|gussa)\b/],
    ['anxious', /\b(anxious|nervous|worried|scared|afraid|panic|stress(ed)?|stressed|exam|tension|dar)\b/],
    ['tired', /\b(tired|exhausted|sleepy|can'?t\s+sleep|no\s+energy|thak)\b/],
    ['happy', /\b(happy|great|good|excited|proud|glad|khush)\b/],
  ];
  const LITE = {
    sad: ['That sounds really heavy, and I am glad you said it out loud. You do not have to fix it right now. What is the hardest part of it?', 'I am here with you. Feeling low is not a failure, it is a signal that something matters. Do you want to tell me what happened?'],
    angry: ['That sounds really frustrating. It makes sense to feel angry about it. Before we decide what to do, what happened right before you felt this way?', 'Anger often means something important was crossed. Take one slow breath with me, then tell me what bothered you most.'],
    anxious: ['That sounds like a lot to carry. Let us slow down together. Breathe in for four, out for six, one time. What is the one thing worrying you most right now?', 'Worry gets loud at night and before big things. You are not alone with it. What is the smallest next step that would help?'],
    tired: ['You sound worn out. Being tired makes everything feel bigger than it is. Is it more a tired body or a tired mind?', 'Rest counts as doing something. What would make the next hour a little gentler for you?'],
    happy: ['I love hearing that. What made today feel good?', 'That is lovely. Hold on to it for a moment. What would you like to remember about it?'],
    none: ['Thank you for telling me. I am listening. Can you say a little more about how you are feeling?', 'I am here and there is no hurry. What is on your mind most right now?'],
  };
  const LITE_KID = {
    sad: ['That sounds like a big, sad feeling. I am here with you. Do you want to tell me what happened?'],
    angry: ['It is okay to feel mad. Let us take a big breath together. What made you feel mad?'],
    anxious: ['Feeling worried is okay. Let us breathe in slowly, then out slowly. What is worrying you?'],
    tired: ['You sound sleepy. A rest might help. What would feel cosy right now?'],
    happy: ['Yay! That sounds nice. Tell me about it!'],
    none: ['Thank you for telling me. Can you tell me a bit more?'],
  };
  function liteReply(text, p, level) {
    const t = String(text || '').toLowerCase();
    const f = (FEELINGS.find(([, re]) => re.test(t)) || ['none'])[0];
    const pool = (p.age < 10 ? LITE_KID : LITE)[f] || LITE.none;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  return { BANDS, TONES, bandFor, isMinor, systemPrompt, rewritePrompt, questPrompt, questPool, liteReply };
});
