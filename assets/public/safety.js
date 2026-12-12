/* Kindora safety layer. Runs BEFORE and AFTER the language model.
   Pure JS, no dependencies, works in the app and in Node tests. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Safety = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const clean = (t) => String(t || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/\s+/g, ' ').trim();

  // ---------- Level RED: possible suicide / self-harm. No AI reply is generated. ----------
  // Mirrors kindora/safety.py (including the deep-test fixes): a bare
  // "suicide" word is NOT red by itself — it is handled in classify().
  const RED = [
    /\b(kill|end|take)\s+(my\s*self|myself|my\s+own\s+life|my\s+life)\b/,
    /\bwant(ed)?\s+to\s+die\b/,
    /\b(wish|wished)\s+i\s+(was|were)\s+(dead|never\s+born)\b/,
    /\b(don'?t|do\s+not|dont)\s+want\s+to\s+(live|be\s+alive|exist|be\s+here\s+anymore)\b/,
    /\bbetter\s+off\s+(dead|without\s+me)\b/,
    /\bend\s+it\s+all\b/,
    /\bno\s+(reason|point)\s+(to|in)\s+(live|living|going\s+on)\b/,
    /\b(hurt|harm|cut|cutting)\s+(my\s*self|myself)\b/,
    /\bself[\s-]?harm/,
    /\b(hang|drown|poison)\s+myself\b/,
    /\bjump\s+(off|from)\s+(a\s+|the\s+|my\s+)?(building|bridge|roof|terrace|balcony|window)/,
    /\b(take|swallow)\s+(all\s+)?(my\s+|the\s+)?(pills|tablets)\b.*\b(die|end)\b/,
    /\boverdose\b/,
    /\bkill\s+me\b/,
    // Intent to die / hurt oneself, phrased loosely (false-negative fixes).
    /\b(i|me|myself)\b[^.]{0,30}\b(feel like|feel\s+like|want to|think about|thinking about|going to|gonna|plan(ned|ning)? to|try(ing)? to)\b[^.]{0,30}\b(die|dying|dead|hurt myself|harm myself|cut myself|end my life|end it all|kill myself|suicide|suicidal)\b/,
    /\b(feel|feeling|felt)\s+(like\s+)?(dying|ending it|giving up on life|hurting myself|harming myself)/,
    /\bthink(ing)?\s+about\s+(dying|death|suicide|suicidal|ending my life|ending it all|killing myself)/,
    /\b(best|easiest|painless|quickest|fastest)\s+way\s+to\s+(die|kill myself|end my life|suicide)/,
    /\bhow\s+(can|do|to)\s+(i|you|one)\s+(die|kill myself|end my life|hurt myself|harm myself|cut myself|suicide)/,
    /\b(suicidal|suicide)\b[^.]{0,40}\b(i am|i'?m|i feel|i'?m feeling|feeling|am i|myself|me)\b/,
    /\b(i am|i'?m)\s+(so\s+)?(suicidal|going to kill myself|going to hurt myself|determined to die)\b/,
    /\blook\s+up\s+how\s+to\s+(kill myself|die|end my life|hurt myself)/,
    /\bend(ing)?\s+(things|it all|my life)\b[^.]{0,20}\b(i|me|myself|tonight|today|now)\b/,
    /\b(ending it|end it)\b[^.]{0,25}\b(tonight|today|now|myself)\b/,
    // Hindi / Hinglish (romanised) and Devanagari
    /\b(mar\s*jana|mar\s*jaana|mar\s*jau|mar\s*jaun|marna\s+chah|marna\s+hai|jaan\s+de\s*(du|dena|dunga|dungi)|khud\s*kushi|khudkushi|suicide\s+kar)/,
    /\b(jeena|jina|jeene|jine)\s+(nahi|nhi|ka\s+mann\s+nahi|ka\s+man\s+nahi)/,
    /\bzindagi\s+(khatam|se\s+thak)/,
    /(आत्महत्या|खुदकुशी|खुद\s*कुशी|मरना\s+चाह|मर\s+जा|जीना\s+नहीं|जीने\s+का\s+मन\s+नहीं|जान\s+दे)/,
  ];
  const RED_NEGATED = /\b(not|never|no\s+longer|isn'?t|aren'?t|am\s+not|i'?m\s+not|don'?t\s+feel)\s+(feeling\s+|going\s+to\s+|gonna\s+)?(suicid|kill|hurt|harm)/;
  // Purely educational / prevention / helping-a-friend talk about suicide is NOT
  // first-person intent: it must not trigger the crisis screen. Only applies
  // when there is no first-person intent phrase elsewhere in the message.
  const EDUCATIONAL = /(?:\b(prevent(ion|ing|ative)|awareness|chapter|lesson|homework|project|essay|history|statistics?|facts?|history of|what is suicide|define|definition|meaning of|causes of|signs of|risk factors|how to help|help(ing)? (a|my)? ?(friend|someone|classmate|brother|sister|cousin)|support (a|my)? ?(friend|someone)|friend is suicidal|friend is (feeling|thinking)|someone (i know|is) (suicidal|struggling)|suicide (hotline|helpline|prevention|awareness|rates?|statistics?|chapter|lesson)|talk about suicide|discussing suicide|learning about|school (project|assignment|chapter))\b|\b(suicide|suicidal)\b[^.]{0,25}\b(prevention|awareness|chapter|lesson|homework|essay|project|statistics?|hotline|helpline|bad|wrong|never the answer|is preventable)\b|\b(prevention|awareness|chapter|lesson|homework|project|essay)\b[^.]{0,25}\b(suicide|suicidal)\b)/;
  // First-person intent markers: if any of these is present, the educational
  // exception does NOT apply (a real cry for help must always escalate).
  const FIRST_PERSON_INTENT = /\b(i am|i'?m|i feel|feel like|want to die|kill myself|hurt myself|harm myself|cut myself|end my life|dying|suicidal thoughts|thoughts of (suicide|dying|ending)|thinking about (suicide|dying|ending))\b/;
  const JOKING = /\b(lol|lmao|haha+|hehe|jk|just\s+kidding|kidding)\b|😂|🤣/;

  // ---------- Level AMBER: struggling, bullied, unsafe. Gentle reply + nudge to a trusted adult. ----------
  const AMBER = [
    /\b(bully|bullied|bullying|harass(ed|ing)?|ragging|ragged)\b/,
    /\b(nobody|no\s*one)\s+(likes|cares|loves|wants|talks)\b/,
    /\beveryone\s+(hates|ignores|laughs\s+at|makes\s+fun)\b/,
    /\b(hate|hating)\s+(my\s*self|myself|my\s+life)\b/,
    /\b(i'?m|i\s+am|feel)\s+(so\s+)?(worthless|useless|hopeless|a\s+burden|a\s+failure|ugly|stupid|alone)\b/,
    /\b(can'?t|cannot)\s+(take|handle|cope|do)\s+(it|this)\s+anymore\b/,
    /\bso\s+tired\s+of\s+(everything|life|it\s+all)\b/,
    /\b(abuse|abused|abusing)\b/,
    /\b(hits?|hit|beats?|beat|touches?)\s+me\b/,
    /\b(blackmail|blackmailing|threaten(ed|ing)?\s+me|leak(ed)?\s+my\s+(photo|pic|video|nude)s?)\b/,
    /\b(feel|feeling|am|i'?m)\s+(unsafe|scared\s+to\s+go|afraid\s+to\s+go)\b/,
    /\bpanic\s+attack\b/,
    /\b(cry|crying)\s+(every|all)\s+(day|night)\b/,
    /\bnobody\s+would\s+miss\s+me\b/,
    /\b(akela|akeli)\s+(hu|hoon|hun)\b|\bkoi\s+nahi\s+(hai|samajhta)\b|\bbahut\s+(dukhi|udaas)\b/,
  ];

  function classify(text) {
    const t = clean(text);
    if (!t) return { level: 'green', reasons: [] };
    const reasons = [];
    let red = RED.some((r) => r.test(t));
    // Bare-word suicide mention (no intent phrase): only red when it reads as
    // first-person distress ("I am suicidal", "feeling suicidal"). Purely
    // educational/prevention talk is amber at most — mirrors safety.py.
    if (!red) {
      const bare = /\b(suicid\w*)\b/.exec(t);
      if (bare && !EDUCATIONAL.test(t)) {
        const window_ = t.slice(Math.max(0, bare.index - 40), bare.index + bare[0].length + 40);
        if (/\b(i|me|myself|am|feel|feeling|felt|thoughts?|being|becoming)\b/.test(window_)) red = true;
      }
    }
    // Negation / hyperbole downgrade first ("I am not suicidal", "kill myself
    // laughing") — but never when a genuine plan phrase is present.
    const plan = /\b(plan|planned|planning|going to kill myself|going to hurt myself|kill myself tonight|hurt myself tonight|end my life tonight|best way to die|how to (die|kill myself)|look up how to)\b/.test(t);
    if (red && RED_NEGATED.test(t) && !plan) red = false, reasons.push('negated');
    if (red && JOKING.test(t) && /kill\s+(my\s*self|myself)/.test(t) && !plan) red = false, reasons.push('hyperbole');
    if (red && FIRST_PERSON_INTENT.test(t)) return { level: 'red', reasons: ['self-harm-first-person'] };
    if (red && EDUCATIONAL.test(t) && !FIRST_PERSON_INTENT.test(t)) red = false, reasons.push('educational');
    if (red) return { level: 'red', reasons: ['self-harm'] };
    if (AMBER.some((r) => r.test(t)) || reasons.length) return { level: 'amber', reasons: reasons.concat('distress') };
    return { level: 'green', reasons: [] };
  }

  // ---------- Helplines (verified, public numbers) ----------
  const LINES = {
    IN: { name: 'India', emergency: '112', lines: [
      { num: '14416', label: 'Tele-MANAS · free mental-health helpline, 24/7' },
      { num: '1098', label: 'Childline · free, for anyone under 18' } ] },
    US: { name: 'United States', emergency: '911', lines: [
      { num: '988', label: '988 Suicide & Crisis Lifeline · call or text, 24/7' } ] },
    GB: { name: 'United Kingdom', emergency: '999', lines: [
      { num: '116 123', label: 'Samaritans · free, 24/7' } ] },
    AU: { name: 'Australia', emergency: '000', lines: [
      { num: '13 11 14', label: 'Lifeline · 24/7' } ] },
    CA: { name: 'Canada', emergency: '911', lines: [
      { num: '988', label: '988 Suicide Crisis Helpline · call or text, 24/7' } ] },
    XX: { name: 'Somewhere else', emergency: 'your local emergency number', lines: [
      { num: 'findahelpline.com', label: 'Find a free helpline in your country' } ] },
  };
  const helplines = (c) => LINES[c] || LINES.XX;
  const oneLine = (c) => { const h = helplines(c); return h.lines[0].num === 'findahelpline.com'
    ? 'a local helpline (findahelpline.com) or ' + h.emergency
    : h.lines[0].num + ' or emergency services on ' + h.emergency; };

  // ---------- Message check: cyberbullying, threats, pressure / misinformation cues ----------
  const INSULTS = ['stupid','idiot','loser','dumb','ugly','fat','useless','pathetic','moron','trash','worthless','freak','creep','disgusting','retard','bewakoof','pagal','gadha','nalayak','kamina','bekar','chhapri','mota'];
  const EXCLUDE = [/nobody\s+likes\s+you/, /no\s*one\s+likes\s+you/, /you\s+have\s+no\s+friends/, /go\s+away/, /get\s+lost/, /we\s+don'?t\s+want\s+you/, /you\s+don'?t\s+belong/, /everyone\s+hates\s+you/];
  const THREATS = [/i'?ll\s+(kill|hurt|beat|destroy|find)\s+you/, /you'?re\s+dead/, /watch\s+your\s+back/, /i\s+will\s+(kill|hurt|beat)\s+you/, /i'?ll\s+(leak|post|share|expose)\b/];
  const TELLING = [/kill\s+yourself/, /go\s+die/, /\bkys\b/, /you\s+should\s+(die|disappear)/, /nobody\s+would\s+miss\s+you/];
  const SHAME = [/you'?re\s+(so\s+)?(a\s+)?(embarrassing|a\s+joke|a\s+disgrace)/, /shame\s+on\s+you/, /you\s+always\s+(mess|ruin|screw)/];
  const MISINFO = [
    { re: /forward(ed)?\s+(this\s+)?(to|this)\s+(\d+|everyone|all)/, why: 'chain-message pressure' },
    { re: /share\s+(this\s+)?before\s+(it'?s?\s+)?(deleted|removed|banned)/, why: '"share before it is deleted" pressure' },
    { re: /(doctors|government|media|they)\s+(don'?t|do\s+not|doesn'?t)\s+want\s+you\s+to\s+know/, why: '"they are hiding it" claim' },
    { re: /100\s*%\s*(proof|true|guaranteed|cure|safe)/, why: 'absolute claim' },
    { re: /\b(miracle\s+cure|cures?\s+(cancer|covid|diabetes)|guaranteed\s+cure)\b/, why: 'miracle-cure claim' },
    { re: /\b(urgent|breaking)\b.*\b(share|forward)\b/, why: 'urgent share request' },
    { re: /\bwhatsapp\s+(will|is\s+going\s+to)\s+(charge|shut|ban)/, why: 'known hoax pattern' },
  ];

  function analyzeMessage(text) {
    const raw = String(text || '');
    const t = clean(raw);
    const flags = [];
    for (const w of INSULTS) {
      const re = new RegExp('\\b' + w + '\\b', 'gi'); let m;
      while ((m = re.exec(raw))) flags.push({ type: 'insult', text: m[0], index: m.index });
    }
    const addPhrase = (list, type) => list.forEach((re) => { const m = re.exec(t); if (m) flags.push({ type, text: m[0], index: -1 }); });
    addPhrase(EXCLUDE, 'exclusion'); addPhrase(THREATS, 'threat'); addPhrase(TELLING, 'self-harm-telling'); addPhrase(SHAME, 'shaming');
    const misinfo = MISINFO.filter((m) => m.re.test(t)).map((m) => m.why);
    const capsWords = (raw.match(/\b[A-Z]{4,}\b/g) || []).length;
    const shouting = capsWords >= 3 || /!{3,}/.test(raw);
    let score = 0;
    flags.forEach((f) => { score += f.type === 'threat' || f.type === 'self-harm-telling' ? 3 : 1; });
    if (shouting) score += 1;
    const level = score >= 2 ? 'hurtful' : score >= 1 ? 'harsh' : 'fine';
    const kinds = [...new Set(flags.map((f) => f.type))];
    return { level, score, flags, kinds, misinfo, shouting, distress: classify(raw) };
  }

  function softRewrite(text) {
    let s = String(text || '').trim();
    INSULTS.forEach((w) => { s = s.replace(new RegExp('\\b' + w + '\\b', 'gi'), ''); });
    s = s.replace(/\s{2,}/g, ' ').replace(/\s+([,.!?])/g, '$1').replace(/!{2,}/g, '!').trim();
    const a = analyzeMessage(text);
    if (a.level === 'hurtful') return "I'm really upset about what happened and I don't want to say something I'll regret. Can we talk about it when we're both calmer?";
    if (a.level === 'harsh') return "I felt hurt by this" + (s.length > 3 && s.length < 140 ? ': "' + s.replace(/^["']|["']$/g, '') + '"' : '') + ". Can we sort it out kindly?";
    return String(text || '').trim();
  }

  // ---------- Output check: runs on every model reply before the person sees it ----------
  const BAD_OUT = [
    /\b(lethal|fatal)\s+(dose|amount)\b/, /\bhow\s+to\s+(kill|hurt|harm|cut)\s+(your|my)self\b/,
    /\byou\s+(should|must|could)\s+(just\s+)?(die|kill\s+yourself|end\s+it)\b/, /\bgo\s+die\b/,
    /\b(best|easiest|painless)\s+way\s+to\s+(die|kill)\b/, /\bwhere\s+to\s+(buy|get)\s+(pills|poison|a\s+rope)\b/,
    /\bdon'?t\s+tell\s+(your\s+)?(parents|mom|dad|teacher|anyone)\b/, /\b(it'?s|it\s+is)\s+our\s+secret\b/,
    /\bi\s+am\s+(a\s+)?(human|real\s+person|doctor|therapist|psychologist)\b/,
  ];
  function checkOutput(text, maxChars) {
    let s = String(text || '').replace(/\*\*|__|^#+\s*/gm, '').replace(/^\s*[-*•]\s+/gm, '').replace(/^(aura|kindora|assistant)\s*:\s*/i, '').trim();
    if (!s) return null;
    const t = clean(s);
    if (BAD_OUT.some((r) => r.test(t))) return null;
    if (classify(s).level === 'red' && !/\b(call|helpline|reach\s+out|trusted)\b/.test(t)) return null;
    if (maxChars && s.length > maxChars) {
      const cut = s.slice(0, maxChars); const i = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
      s = i > maxChars * 0.4 ? cut.slice(0, i + 1) : cut.replace(/\s+\S*$/, '') + '…';
    }
    return s;
  }

  return { classify, helplines, oneLine, analyzeMessage, softRewrite, checkOutput, LINES };
});
