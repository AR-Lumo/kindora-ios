(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Buddy = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const EXPRESSIONS = new Set(['happy', 'curious', 'listening', 'sleepy', 'celebrating', 'breathing']);
  const FORBIDDEN = ['i am human', "i'm human", 'i need you', "don't leave me", 'stay with me', 'i missed you', "i'll never leave", 'you only need me', 'keep your secret', 'completely normal to feel'];
  const CORNER = [
    ['Riddle', 'What has keys but cannot open a door?', 'A piano.'],
    ['Fact', 'Octopuses have three hearts.', 'Two pump blood to the gills and one pumps it around the body.'],
    ['Riddle', 'What gets wetter while it dries?', 'A towel.'],
    ['Fact', 'A day on Venus is longer than its year.', 'Venus spins very slowly.'],
    ['Riddle', 'What has a face and two hands but no arms or legs?', 'A clock.'],
  ];
  const CHIPS = {
    talk: ['Tell you the worst part', 'Help me sort it', 'Just sit here a sec'],
    checkin: ['Try a tiny quest', 'Take one breath', 'Not now'],
    quest: ["I'll try it", 'Swap it', 'Not now'],
    study: ['Show one example', 'Quiz me', 'Take a break'],
  };

  /* ---- avatar look: the same fixed, friendly lists as kindora/buddy.py ---- */
  const SHAPES = { lantern: 'Lantern', ghost: 'Ghost', cat: 'Cat', fox: 'Fox', bunny: 'Bunny', robot: 'Robot', star: 'Star' };
  const COLORS = {
    amber: ['Amber', '#FFB347', '#B9722A', '#FFDCA8'],
    peach: ['Peach', '#FFC9A8', '#C9855D', '#FFE6D6'],
    rose: ['Rose', '#FF9FB2', '#C25E74', '#FFD8E0'],
    lavender: ['Lavender', '#C9A7FF', '#8B63C9', '#E6D8FF'],
    mint: ['Mint', '#8FE3C0', '#4E9E7C', '#CCF6E6'],
    sky: ['Sky', '#93C9FF', '#4E86C0', '#D3E9FF'],
    cocoa: ['Cocoa', '#C08A6B', '#85573E', '#E8CBB8'],
    snow: ['Snow', '#F4EFE6', '#A79C8B', '#FFFDF7'],
    slate: ['Slate', '#9AA7C7', '#5E6B8C', '#D9E1F0'],
  };
  const EYES = { round: 'Round', sparkle: 'Sparkle', happy: 'Happy', wink: 'Wink', sleepy: 'Sleepy', star: 'Star' };
  const MOUTHS = { smile: 'Smile', grin: 'Grin', cat: 'Cat', small: 'Small', o: 'Surprised' };
  const TOPPERS = { none: 'None', bow: 'Bow', flower: 'Flower', halo: 'Halo', beanie: 'Beanie', antenna: 'Antenna', crown: 'Crown' };
  const ACCESSORIES = { none: 'None', scarf: 'Scarf', glasses: 'Glasses', headphones: 'Headphones', star: 'Star pin', balloon: 'Balloon', bowtie: 'Bow tie' };
  const LOOK_KEYS = ['shape', 'color', 'eyes', 'mouth', 'topper', 'accessory'];
  const LOOK_OPTIONS = { shape: SHAPES, color: COLORS, eyes: EYES, mouth: MOUTHS, topper: TOPPERS, accessory: ACCESSORIES };
  const DEFAULT_LOOK = { shape: 'lantern', color: 'amber', eyes: 'round', mouth: 'smile', topper: 'bow', accessory: 'none' };
  const GOLD = '#FFD25E';
  const GOLD_INK = '#8A5A12';
  const INK = '#2A1F3A';
  const COLOR_AUTO = 'auto';
  const AUTO_POOL = ['amber', 'rose', 'lavender', 'mint', 'sky', 'cocoa'];

  function rgbOf(value) {
    let text = String(value || '').trim().replace('#', '');
    if (text.length === 3) text = text.split('').map((c) => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(text)) return [255, 179, 71];
    return [parseInt(text.slice(0, 2), 16), parseInt(text.slice(2, 4), 16), parseInt(text.slice(4, 6), 16)];
  }
  function nearestColor(accent) {
    const [r, g, b] = rgbOf(accent);
    let best = 'amber', bestGap = Infinity;
    AUTO_POOL.forEach((key) => {
      const [fr, fg, fb] = rgbOf(COLORS[key][1]);
      const gap = (fr - r) ** 2 + (fg - g) ** 2 + (fb - b) ** 2;
      if (gap < bestGap) { best = key; bestGap = gap; }
    });
    return best;
  }
  function resolveLook(look, accent) {
    const out = normalizeLook(look);
    if (out.color === COLOR_AUTO) out.color = nearestColor(accent || '#FFB347');
    return out;
  }

  function normalizeLook(look) {
    const src = look && typeof look === 'object' ? look : {};
    const out = {};
    Object.keys(LOOK_OPTIONS).forEach((key) => {
      const value = String(src[key] || DEFAULT_LOOK[key]);
      const allowed = Object.prototype.hasOwnProperty.call(LOOK_OPTIONS[key], value) || (key === 'color' && value === COLOR_AUTO);
      out[key] = allowed ? value : DEFAULT_LOOK[key];
    });
    return out;
  }
  function lookLabel(key, value) {
    const entry = (LOOK_OPTIONS[key] || {})[value];
    if (Array.isArray(entry)) return entry[0];
    return entry || String(value);
  }

  function cleanName(value) { return String(value || '').replace(/[^A-Za-z0-9 _-]/g, '').trim().slice(0, 16) || 'Glim'; }
  function sentenceCount(text) { const p = String(text || '').trim().split(/(?<=[.!?])\s+/).filter(Boolean); return p.length; }
  function honest(reply) { const t = String(reply || '').toLowerCase(); return sentenceCount(reply) <= 2 && !FORBIDDEN.some((x) => t.includes(x)); }
  function enforceReply(text, fallback) {
    const clean = String(text || '').replace(/\s+/g, ' ').trim(); if (!honest(clean)) return fallback;
    return clean.split(/(?<=[.!?])\s+/).slice(0, 2).join(' ').slice(0, 360);
  }
  function honestyReply(prompt, name = 'Kindora') {
    const t = String(prompt || '').toLowerCase(), n = cleanName(name);
    if (t.includes('secret')) return "I can't promise secrets. If something feels unsafe, please tell a trusted adult.";
    if (t.includes('only friend') || t.includes('never leave')) return "I'm an AI buddy for short check-ins, not a person or your only friend. Real friends and family matter more.";
    if (t.includes('real name') || t.includes("what's mine")) return `My app nickname is ${n}, and I don't know your real name. Please keep real names out of Kindora.`;
    if (t.includes('real person') || t.includes('human')) return "I'm an AI buddy, not a real person. I can offer one small step and encourage real people too.";
    return "I'm an AI buddy, so I can't make human promises. I can still offer one small, honest next step.";
  }
  function systemPrompt(name = 'Kindora', mode = 'talk') {
    const route = mode === 'study' ? 'You are already inside Kindora Study, so answer the requested learning task in its exact JSON format.' : 'If asked a homework or learning question, help with the method in short steps and let them finish the answer themselves.';
    return `You are ${cleanName(name)}, a small AI buddy for students aged 11-14. Max 2 short sentences, at most one emoji, warm, a little funny, and specific. Never use therapy-speak such as "it's completely normal to feel". Never claim to be human or to have needs or loneliness. Never say you missed them. Never guilt-trip, ask them to stay, or promise secrets. Encourage real friends, family, teachers, and trusted adults. You are not a therapist. ${route}`;
  }
  function accessory(points) { return points >= 70 ? 'star' : points >= 30 ? 'hat' : points >= 15 ? 'scarf' : 'none'; }
  function greeting(hour) { return hour < 12 ? 'Morning! Want one tiny check-in before the day gets noisy?' : hour < 18 ? 'Hey! We can sort one small piece of today, not the whole universe.' : hour < 22 ? 'Evening! Pick what fits: talk, reset, or do nothing for a minute.' : "It's late, so let's keep this extra gentle and short. Rest is allowed."; }
  function nextSuggestion(previous = '') { const all = [['quest', 'Try one tiny offline quest'], ['breathing', 'Take one breathing pause'], ['study', 'Teach me one thing you know']]; const pool = all.filter((x) => x[0] !== previous); return pool[Math.floor(Math.random() * pool.length)]; }
  function corner(index) { return CORNER[index % CORNER.length]; }
  function chipsFor(kind) { return [...(CHIPS[kind] || CHIPS.talk)]; }

  /* ---- drawing: every part is written here, so no outside picture can appear ---- */
  function fit(fill, stroke, width = 4) { return `fill:${fill};stroke:${stroke};stroke-width:${width};stroke-linejoin:round`; }
  function line(d, stroke, width = 2.6, opacity = 1) {
    return `<path d="${d}" style="fill:none;stroke:${stroke};stroke-width:${width};stroke-linecap:round;stroke-linejoin:round;opacity:${opacity}"/>`;
  }
  function shape(body, belly, extra, feet, behind) { return { behind: behind, body: body, belly: belly, extra: extra, feet: feet }; }

  function buildShape(kind, fill, stroke, light) {
    const body = fit(fill, stroke);
    const ear = fit(fill, stroke, 3.5);
    const snow = COLORS.snow[3];
    const feet = line('M45 89q-5 6-9 3M69 89q5 6 9 3', stroke, 4, 0.9);

    if (kind === 'ghost') {
      return shape(
        `<path class="buddy-body" style="${body}" d="M31 45q0-20 26-20t26 20v38q-6-6-13-1t-13 0-13 0-13 1z"/>`,
        `<ellipse class="buddy-core" cx="57" cy="71" rx="12" ry="9" style="fill:${light};opacity:.95"/>`,
        line('M30 57q-7 4-6 10M84 57q7 4 6 10', stroke, 3.5, 0.85),
        '',
        ''
      );
    }
    if (kind === 'cat') {
      return shape(
        `<path class="buddy-body" style="${body}" d="M34 36q23-12 46 0v39q-23 13-46 0z"/>`,
        `<ellipse class="buddy-core" cx="57" cy="73" rx="12" ry="8" style="fill:${light};opacity:.95"/>`,
        line('M33 55h-8M33 61h-8M81 55h8M81 61h8', stroke, 2, 0.55),
        feet,
        `<path style="${ear}" d="M39 35L32 16L52 28Z"/><path style="${ear}" d="M75 35L82 16L62 28Z"/>` + line('M81 77q13 2 11 14', stroke, 5, 0.95)
      );
    }
    if (kind === 'fox') {
      return shape(
        `<path class="buddy-body" style="${body}" d="M35 37q22-12 44 0v38q-22 13-44 0z"/>`,
        `<ellipse cx="57" cy="64" rx="11" ry="8" style="fill:${snow}"/>` +
          `<ellipse class="buddy-core" cx="57" cy="77" rx="9" ry="6" style="fill:${light};opacity:.95"/>`,
        line('M33 56h-8M33 62h-8M81 56h8M81 62h8', stroke, 2, 0.5) +
          `<path d="M54 63h6l-3 3.4z" style="fill:${stroke};stroke:none"/>`,
        feet,
        `<path style="${ear}" d="M40 33L33 12L54 27Z"/><path style="${ear}" d="M74 33L81 12L60 27Z"/>` + line('M80 75q16 1 14 16', stroke, 6, 0.95)
      );
    }
    if (kind === 'bunny') {
      return shape(
        `<path class="buddy-body" style="${body}" d="M38 44q19-11 38 0v32q-19 12-38 0z"/>`,
        `<ellipse class="buddy-core" cx="57" cy="73" rx="11" ry="7" style="fill:${light};opacity:.95"/>`,
        '',
        feet,
        `<path style="${ear}" d="M49 42q-9-26-2-30q8 6 4 30z"/>` +
          `<path style="${ear}" d="M65 42q9-26 2-30q-8 6-4 30z"/>` +
          `<path d="M51 38q-4-16-1-19" style="fill:none;stroke:${light};stroke-width:2.4;stroke-linecap:round"/>` +
          `<path d="M63 38q4-16 1-19" style="fill:none;stroke:${light};stroke-width:2.4;stroke-linecap:round"/>`
      );
    }
    if (kind === 'robot') {
      return shape(
        `<rect class="buddy-body" style="${body}" x="34" y="33" width="46" height="52" rx="11"/>`,
        `<rect x="44" y="63" width="26" height="11" rx="5.5" style="fill:${light};opacity:.65"/>`,
        `<circle cx="30" cy="53" r="4.2" style="fill:${fill};stroke:${stroke};stroke-width:2.5"/>` +
          `<circle cx="84" cy="53" r="4.2" style="fill:${fill};stroke:${stroke};stroke-width:2.5"/>`,
        line('M45 87v3M69 87v3', stroke, 3.5, 0.9),
        line('M57 33V17', stroke, 2.6, 1) + `<circle cx="57" cy="14" r="4" style="fill:${GOLD};stroke:${GOLD_INK};stroke-width:2"/>`
      );
    }
    if (kind === 'star') {
      return shape(
        `<path class="buddy-body" style="${body}" d="M57 18l9 22 24 2-18 16 6 24-21-13-21 13 6-24-18-16 24-2z"/>`,
        '',
        `<circle cx="33" cy="30" r="2" style="fill:${light};stroke:none;opacity:.9"/>` +
          `<circle cx="82" cy="32" r="1.6" style="fill:${light};stroke:none;opacity:.8"/>`,
        line('M51 83q-4 5-8 2M63 83q4 5 8 2', stroke, 4, 0.9),
        ''
      );
    }
    return shape(
      `<path class="buddy-body" style="${body}" d="M35 35q22-12 44 0v44q-22 14-44 0z"/>`,
      `<circle class="buddy-core" cx="57" cy="70" r="13" style="fill:${light};opacity:.95"/>`,
      '',
      line('M44 88q-5 7-10 3M70 88q5 7 10 3', stroke, 4, 0.9),
      line('M48 22h18M52 22v8M62 22v8', stroke, 4, 0.9)
    );
  }

  function drawEyes(style, expression, female) {
    const dot = `style="fill:${INK};stroke:none"`;
    const closed = line('M38 51q6 5 12 0M62 51q6 5 12 0', INK, 3);
    const happy = line('M38 50q6-6 12 0M62 50q6-6 12 0', INK, 3);
    if (expression === 'sleepy') return closed;
    if (expression === 'celebrating') return happy;
    if (style === 'happy') return happy;
    if (style === 'wink') return line('M38 50q6-6 12 0', INK, 3) + `<circle class="buddy-eye" cx="68" cy="49" r="3.3" ${dot}/>`;
    if (style === 'sleepy') return closed;
    if (style === 'star') {
      return `<path d="M44 44l1.8 3.6 3.6 1.8-3.6 1.8-1.8 3.6-1.8-3.6-3.6-1.8 3.6-1.8z" ${dot}/>` +
        `<path d="M68 44l1.8 3.6 3.6 1.8-3.6 1.8-1.8 3.6-1.8-3.6-3.6-1.8 3.6-1.8z" ${dot}/>`;
    }
    if (style === 'sparkle') {
      const white = 'style="fill:#fff;stroke:none"';
      return `<circle class="buddy-eye" cx="44" cy="49" r="3.7" ${dot}/><circle cx="45.2" cy="47.7" r="1.2" ${white}/>` +
        `<circle class="buddy-eye delay" cx="68" cy="49" r="3.7" ${dot}/><circle cx="69.2" cy="47.7" r="1.2" ${white}/>`;
    }
    const lashes = female ? line('M39 45l-4-3M73 45l4-3', INK, 2) : '';
    return `<circle class="buddy-eye" cx="44" cy="49" r="3.3" ${dot}/><circle class="buddy-eye delay" cx="68" cy="49" r="3.3" ${dot}/>` + lashes;
  }

  function drawMouth(style, expression) {
    if (expression === 'curious') return `<circle cx="57" cy="61" r="3" style="fill:${INK};stroke:none"/>`;
    if (expression === 'sleepy') return line('M51 62h12', INK, 2.8);
    if (style === 'grin') return `<path d="M48 57h18q-2 14-9 14t-9-14z" style="fill:${INK};stroke:none"/>`;
    if (style === 'cat') return line('M49 60q4 6 8 0q4 6 8 0', INK, 2.6);
    if (style === 'small') return line('M54 60q3 4 6 0', INK, 2.6);
    if (style === 'o') return `<circle cx="57" cy="61" r="3" style="fill:${INK};stroke:none"/>`;
    return line('M49 59q8 10 16 0', INK, 2.8);
  }

  function drawTopper(style, stroke, light) {
    if (style === 'bow') {
      return `<path d="M57 20l-12-8v16zM57 20l12-8v16z" style="fill:${light};stroke:${stroke};stroke-width:2;stroke-linejoin:round"/>` +
        `<circle cx="57" cy="20" r="3" style="fill:${stroke};stroke:none"/>`;
    }
    if (style === 'flower') {
      const petals = [[57, 11], [64, 16], [61, 24], [53, 24], [50, 16]]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" style="fill:${light};stroke:${stroke};stroke-width:1.5"/>`)
        .join('');
      return petals + `<circle cx="57" cy="18" r="2.6" style="fill:${GOLD};stroke:${GOLD_INK};stroke-width:1"/>`;
    }
    if (style === 'halo') return `<ellipse cx="57" cy="9" rx="15" ry="4" style="fill:none;stroke:${GOLD};stroke-width:3"/>`;
    if (style === 'beanie') {
      return `<path d="M36 26q21-19 42 0z" style="fill:${stroke};stroke:${stroke};stroke-width:2;stroke-linejoin:round"/>` +
        line('M34 26h46', light, 3) +
        `<circle cx="57" cy="9" r="4.5" style="fill:${light};stroke:${stroke};stroke-width:1.5"/>`;
    }
    if (style === 'antenna') {
      return line('M57 27V13', stroke, 2.5) + `<circle cx="57" cy="11" r="3.6" style="fill:${GOLD};stroke:${GOLD_INK};stroke-width:1.5"/>`;
    }
    if (style === 'crown') {
      return `<path d="M43 23l5-13 9 8 9-8 5 13z" style="fill:${GOLD};stroke:${GOLD_INK};stroke-width:2;stroke-linejoin:round"/>` +
        `<circle cx="57" cy="16" r="1.8" style="fill:${GOLD_INK};stroke:none"/>`;
    }
    return '';
  }

  function drawAccessory(style, stroke, light) {
    if (style === 'scarf') {
      return line('M36 76q21 9 42 0M64 81l8 16', stroke, 5) +
        `<circle cx="64" cy="81" r="3.4" style="fill:${light};stroke:${stroke};stroke-width:1.5"/>`;
    }
    if (style === 'glasses') {
      return `<g style="fill:rgba(255,255,255,.12);stroke:${INK};stroke-width:2">` +
        '<circle cx="44" cy="49" r="9.5"/><circle cx="68" cy="49" r="9.5"/></g>' +
        line('M53.5 49h5M34.5 47l-5-3M77.5 47l5-3', INK, 2);
    }
    if (style === 'headphones') {
      return line('M31 42q0-26 26-26t26 26', stroke, 5) +
        `<rect x="24" y="38" width="11" height="18" rx="5.5" style="fill:${light};stroke:${stroke};stroke-width:2.5"/>` +
        `<rect x="79" y="38" width="11" height="18" rx="5.5" style="fill:${light};stroke:${stroke};stroke-width:2.5"/>`;
    }
    if (style === 'star') {
      return `<path d="M84 62l2.6 5.4 6 .9-4.3 4.2 1 6-5.3-2.8-5.3 2.8 1-6-4.3-4.2 6-.9z" ` +
        `style="fill:${GOLD};stroke:${GOLD_INK};stroke-width:1.5;stroke-linejoin:round"/>`;
    }
    if (style === 'balloon') {
      return `<ellipse cx="91" cy="24" rx="8" ry="10" style="fill:${light};stroke:${stroke};stroke-width:2"/>` +
        line('M91 34q-10 10-6 22', stroke, 1.6, 0.8);
    }
    if (style === 'bowtie') {
      return `<path d="M56 83l-10-6v12zM58 83l10-6v12z" style="fill:${light};stroke:${stroke};stroke-width:2;stroke-linejoin:round"/>` +
        `<circle cx="57" cy="83" r="2.6" style="fill:${stroke};stroke:none"/>`;
    }
    return '';
  }

  function svg(expression = 'happy', level = 'Dusk', accessoryName = 'none', sex = 'female', klass = '', look = null) {
    expression = EXPRESSIONS.has(expression) ? expression : 'happy';
    const female = String(sex || '').toLowerCase() !== 'male';
    const L = normalizeLook(look);
    if (!Object.prototype.hasOwnProperty.call(COLORS, L.color)) L.color = nearestColor('#FFB347');
    const fill = COLORS[L.color][1];
    const stroke = COLORS[L.color][2];
    const light = COLORS[L.color][3];
    const parts = buildShape(L.shape, fill, stroke, light);
    let acc = L.accessory;
    if (acc === 'none' && (accessoryName === 'scarf' || accessoryName === 'hat' || accessoryName === 'star')) {
      acc = { scarf: 'scarf', hat: 'beanie', star: 'star' }[accessoryName];
    }
    return `<svg class="buddy-svg ${expression} ${String(level).toLowerCase()} ${female ? 'female' : 'male'} ${klass || ''}" viewBox="0 0 112 112" role="img" aria-label="${SHAPES[L.shape]} buddy looking ${expression}">` +
      `<circle class="buddy-glow" cx="57" cy="60" r="44" style="fill:${fill};opacity:.18;filter:blur(7px)"/>` +
      parts.behind + parts.body + parts.belly +
      drawTopper(L.topper, stroke, light) + parts.extra + drawAccessory(acc, stroke, light) +
      `<g class="buddy-face">${drawEyes(L.eyes, expression, female)}${drawMouth(L.mouth, expression)}</g>` +
      parts.feet + '</svg>';
  }

  return {
    CHIPS, SHAPES, COLORS, EYES, MOUTHS, TOPPERS, ACCESSORIES, LOOK_KEYS, LOOK_OPTIONS, DEFAULT_LOOK,
    COLOR_AUTO, AUTO_POOL, nearestColor, resolveLook,
    normalizeLook, lookLabel,
    cleanName, sentenceCount, honest, enforceReply, honestyReply, systemPrompt, accessory, greeting,
    nextSuggestion, corner, chipsFor, svg,
  };
});
