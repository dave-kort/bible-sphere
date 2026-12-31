// The colors of the sphere: bronze, copper and sand unless someone picks another in Settings, under The sphere.
// Every color in sphere.js is written once, in bronze. Another scheme swaps the hues for its own and leaves the lightness alone,
// so near and far, a chosen verse, every name and every number stand out just as they do in bronze. The theme islands keep their
// own greens, browns and reds in every scheme. The bars and pages follow Cream, White or Dark, as before.
// a, b: the hues that bronze's reddest and yellowest become, in degrees (OKLCH); c: how strong the color is beside bronze; k: a shade lighter or darker
export const SCHEMES = [
  { id: 'bronze', name: 'Bronze' },
  { id: 'amber', name: 'Amber glow', a: 58, b: 92, c: 1.32, k: 1.02 },
  { id: 'ruby', name: 'Ruby', a: 23, b: 50, c: 1.18, k: 0.93 },
  { id: 'rose', name: 'Rose gold', a: 8, b: 48, c: 0.72, k: 1.02 },
  { id: 'forest', name: 'Forest', a: 158, b: 112, c: 0.95, k: 0.99 },
  { id: 'ocean', name: 'Ocean', a: 262, b: 200, c: 0.98, k: 1.0 },
  { id: 'amethyst', name: 'Amethyst', a: 322, b: 290, c: 1.08, k: 0.98 },
  { id: 'moon', name: 'Moonlight', a: 260, b: 90, c: 0.13, k: 1.03 },
  { id: 'aurora', name: 'Northern lights', a: 312, b: 138, c: 1.02, k: 1.0 }
];
export const schemeOf = id => SCHEMES.find(s => s.id === id) || SCHEMES[0];

const toLin = v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4, toByte = v => Math.round(255 * Math.max(0, Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)));
export const linOf = hex => [1, 3, 5].map(q => toLin(parseInt(hex.slice(q, q + 2), 16) / 255));
const rgbOf = (L, C, h) => {
  const a = C * Math.cos(h), b = C * Math.sin(h), l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s];
};
// one color, given and returned as linear red, green and blue
export function tone(s, [r, g, b]) {
  if (!s.c) return [r, g, b];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), t = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = Math.min(1, (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * t) * s.k), A = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * t, B = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * t;
  const was = Math.atan2(B, A) * 180 / Math.PI, h = (s.a + (s.b - s.a) * Math.max(0, Math.min(1, (was - 45) / 50))) * Math.PI / 180, top = Math.max(1, r, g, b);
  let C = Math.hypot(A, B) * s.c, out = rgbOf(L, C, h);
  for (let n = 0; n < 40 && (Math.min(...out) < -1e-5 || Math.max(...out) > top + 1e-5); n++) out = rgbOf(L, C *= 0.94, h);     // a color no screen can show steps back until one can
  return out.map(v => Math.max(0, Math.min(top, v)));
}
export const toneHex = (s, hex) => s.c ? '#' + tone(s, linOf(hex)).map(v => toByte(v).toString(16).padStart(2, '0')).join('') : hex;

// ---------- the choices, in Settings ----------
// each is shown as a small glass ball in its own colors (.hues in sphere.css), with its name under it
export function choices(now) {
  return `<div class="opt" style="border:0;min-height:40px"><span id="hueT">Color<small>Bronze is the site’s own. Tap another to try it</small></span></div><div class="hues" role="group" aria-labelledby="hueT">${SCHEMES.map(s => `<button aria-pressed="${s === now}" data-hue="${s.id}"><i style="--h1:${toneHex(s, '#eda758')};--h2:${toneHex(s, '#c66f36')};--h3:${toneHex(s, '#6e3f1c')}"></i>${s.name}</button>`).join('')}</div>`;
}
