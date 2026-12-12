/* Theme helpers: auto theme by time, colour maths, and background colour picking. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.KindoraTheme = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const THEMES = ['Sunset', 'Daybreak', 'Mint Calm', 'Forest', 'Ocean', 'Midnight Aurora', 'Cotton Candy', 'Paper Focus'];
  const TOKENS = ['bg', 'bg2', 'ink', 'muted', 'faint', 'line', 'amber', 'coral', 'mint', 'violet', 'button-ink'];

  const slug = (name) => String(name || '').toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'custom';
  const autoBase = (hour) => (hour >= 6 && hour < 18 ? 'Daybreak' : hour >= 18 && hour < 20 ? 'Sunset' : 'Midnight Aurora');
  const autoMode = (hour) => (hour >= 6 && hour < 18 ? 'light' : 'dark');

  function hex(value, fallback) {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(String(value || '').trim());
    if (!m) return fallback || [0, 0, 0];
    let v = m[1];
    if (v.length === 3) v = v.split('').map((c) => c + c).join('');
    return [parseInt(v.slice(0, 2), 16), parseInt(v.slice(2, 4), 16), parseInt(v.slice(4, 6), 16)];
  }
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  const toHex = (rgb) => '#' + rgb.map((n) => clamp(n).toString(16).padStart(2, '0')).join('');
  const mix = (a, b, t) => a.map((n, i) => n + (b[i] - n) * t);
  const rgba = (rgb, a) => `rgba(${clamp(rgb[0])},${clamp(rgb[1])},${clamp(rgb[2])},${a})`;

  // Make a full, readable palette from one background colour and one accent colour.
  function buildPalette(backgroundColor, accentColor, dark) {
    const bg = hex(backgroundColor, [19, 15, 38]);
    const accent = hex(accentColor, [255, 179, 71]);
    const white = [255, 255, 255], inkBase = [24, 20, 34];
    const ink = dark ? mix(white, accent, 0.1) : mix(inkBase, accent, 0.06);
    const bg2 = dark ? mix(bg, white, 0.07) : mix(bg, inkBase, 0.07);
    return {
      bg: toHex(bg),
      bg2: toHex(bg2),
      ink: toHex(ink),
      muted: rgba(ink, dark ? 0.72 : 0.68),
      faint: rgba(ink, dark ? 0.5 : 0.48),
      line: rgba(accent, dark ? 0.28 : 0.3),
      amber: toHex(accent),
      coral: toHex(mix(accent, [224, 80, 61], 0.5)),
      mint: toHex(mix(accent, [70, 200, 160], 0.6)),
      violet: toHex(mix(accent, dark ? white : [155, 107, 255], 0.55)),
      'button-ink': dark ? toHex(bg) : '#ffffff',
    };
  }

  function vars(tokens) {
    return Object.entries(tokens || {}).map(([k, v]) => `--${k}:${v}`).join(';');
  }

  // Pick the average colour of an image (used when the user imports a background).
  function extractColor(src, done) {
    const img = new Image();
    img.onload = () => {
      try {
        const size = 48, c = document.createElement('canvas');
        c.width = size; c.height = size;
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, size, size);
        const d = ctx.getImageData(0, 0, size, size).data;
        let r = 0, g = 0, b = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) {
          if (d[i + 3] < 30) continue;
          r += d[i]; g += d[i + 1]; b += d[i + 2]; n++;
        }
        done(n ? toHex([r / n, g / n, b / n]) : '#3a2145');
      } catch { done('#3a2145'); }
    };
    img.onerror = () => done('#3a2145');
    img.src = src;
  }

  // Build both light and dark palettes from an imported background picture.
  function backgroundPalettes(color, accent) {
    const base = hex(color, [58, 33, 69]);
    const accentRgb = accent ? hex(accent, [255, 179, 71]) : mix(base, [255, 255, 255], 0.35);
    return {
      dark: buildPalette(toHex(mix(base, [0, 0, 0], 0.55)), toHex(accentRgb), true),
      light: buildPalette(toHex(mix(base, [255, 255, 255], 0.72)), toHex(mix(accentRgb, [0, 0, 0], 0.18)), false),
    };
  }

  return { THEMES, TOKENS, slug, autoBase, autoMode, buildPalette, backgroundPalettes, extractColor, vars };
});
