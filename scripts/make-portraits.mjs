// Draws the tamarin portraits (one per troupe) and the app logo from one parametric face.
// Run from the repo root: node scripts/make-portraits.mjs
import { mkdirSync, writeFileSync } from 'node:fs';

const SPECIES = {
  empereur: { disc: '#1f5a3c', fur: '#7d8088', furDark: '#55575e', face: '#2a2526', muzzle: '#3a3334', eye: '#e8a23a', moustache: '#ffffff', crown: '#5c4a3c' },
  lion_dore: { disc: '#6b2f14', fur: '#f29b1d', furDark: '#c9690e', face: '#3b2a26', muzzle: '#4a3530', eye: '#7a4a1e', mane: '#ffb52e' },
  pinche: { disc: '#1d4b63', fur: '#6b4a35', furDark: '#4a3122', face: '#2b2424', muzzle: '#3a3030', eye: '#d9a04a', crest: '#ffffff' },
  mains_dorees: { fur: '#3d3a44', furDark: '#26242b', face: '#1a1719', muzzle: '#2a2527', eye: '#e0a13c', paws: '#f6b024', disc: '#5a3b12' },
  bicolore: { disc: '#5b2a4a', fur: '#f3efe6', furDark: '#cfc8ba', face: '#1d1a1b', muzzle: '#2a2526', eye: '#c98b3a', bald: true, ears: '#1d1a1b' },
  goeldi: { fur: '#34313b', furDark: '#211f26', face: '#17151a', muzzle: '#27242a', eye: '#d28a3e', shaggy: true, disc: '#5b56a8' },
  moustaches: { disc: '#3f5a1c', fur: '#5a4636', furDark: '#3b2c21', face: '#231d1b', muzzle: '#f4f0e8', eye: '#d79a44', smallMoustache: '#ffffff' },
};

function face(s) {
  const p = [];
  // Mane or shaggy outline behind the head.
  if (s.mane) {
    const spikes = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const r = i % 2 ? 150 : 128;
      spikes.push(`${256 + Math.cos(a) * r},${250 + Math.sin(a) * r}`);
    }
    p.push(`<polygon points="${spikes.join(' ')}" fill="${s.mane}" stroke="${s.mane}" stroke-width="26" stroke-linejoin="round"/>`);
  }
  if (s.shaggy) {
    p.push(`<path d="M132 296 Q112 204 160 152 Q206 104 256 108 Q306 104 352 152 Q400 204 380 296 Q370 362 256 376 Q142 362 132 296Z" fill="${s.furDark}" stroke="${s.furDark}" stroke-width="14" stroke-linejoin="round"/>`);
  }
  // Ears.
  const ear = s.ears ?? s.furDark;
  p.push(`<circle cx="146" cy="232" r="34" fill="${ear}"/><circle cx="366" cy="232" r="34" fill="${ear}"/>`);
  p.push(`<circle cx="146" cy="232" r="18" fill="#000" opacity="0.25"/><circle cx="366" cy="232" r="18" fill="#000" opacity="0.25"/>`);
  // Head.
  p.push(`<ellipse cx="256" cy="246" rx="112" ry="116" fill="${s.fur}"/>`);
  p.push(`<ellipse cx="256" cy="200" rx="92" ry="60" fill="#fff" opacity="0.08"/>`);
  if (s.crown) p.push(`<path d="M186 160 Q256 110 326 160 Q300 176 256 176 Q212 176 186 160Z" fill="${s.crown}"/>`);
  // Face mask.
  p.push(`<path d="M176 250 Q176 186 222 190 Q256 204 290 190 Q336 186 336 250 Q336 330 256 336 Q176 330 176 250Z" fill="${s.face}"/>`);
  if (s.bald) p.push(`<ellipse cx="256" cy="190" rx="86" ry="52" fill="${s.face}"/>`);

  // Crest of the cotton-top.
  if (s.crest) {
    p.push(`<path d="M196 176 Q170 96 214 70 Q224 104 240 62 Q256 20 272 62 Q288 104 298 70 Q342 96 316 176 Q256 150 196 176Z" fill="${s.crest}"/>`);
    p.push(`<path d="M214 168 Q256 140 298 168" fill="none" stroke="#000" stroke-opacity="0.12" stroke-width="8" stroke-linecap="round"/>`);
  }
  // Eyes.
  for (const x of [220, 292]) {
    p.push(`<circle cx="${x}" cy="244" r="25" fill="#fff"/>`);
    p.push(`<circle cx="${x}" cy="246" r="20" fill="${s.eye}"/>`);
    p.push(`<circle cx="${x}" cy="247" r="11" fill="#14100f"/>`);
    p.push(`<circle cx="${x + 6}" cy="239" r="5.5" fill="#fff"/>`);
  }
  // Muzzle, nose, smile.
  p.push(`<ellipse cx="256" cy="296" rx="44" ry="34" fill="${s.muzzle}"/>`);
  const ink = s.muzzle === '#f4f0e8' ? '#231d1b' : '#0e0b0b';
  p.push(`<path d="M244 282 Q256 274 268 282 Q262 292 256 292 Q250 292 244 282Z" fill="${ink}"/>`);
  p.push(`<path d="M238 304 Q256 320 274 304" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`);
  // The emperor's moustache: two long white curls.
  if (s.moustache) {
    const half = (sx) =>
      `<path transform="translate(256 0) scale(${sx} 1)" d="M6 292 Q40 268 84 286 Q140 310 150 366 Q156 410 122 424 Q142 392 118 362 Q92 330 44 326 Q16 324 6 308Z" fill="${s.moustache}"/>`;
    p.push(half(1), half(-1));
    p.push(`<path d="M244 282 Q256 274 268 282 Q262 292 256 292 Q250 292 244 282Z" fill="${ink}"/>`);
  }
  if (s.smallMoustache) {
    p.push(`<path d="M256 300 Q226 286 196 306 Q224 312 256 312 Q288 312 316 306 Q286 286 256 300Z" fill="${s.smallMoustache}"/>`);
    p.push(`<path d="M246 286 Q256 280 266 286 Q260 294 256 294 Q252 294 246 286Z" fill="${ink}"/>`);
  }
  // Golden hands raised under the chin.
  if (s.paws) {
    for (const x of [196, 316]) {
      p.push(`<ellipse cx="${x}" cy="372" rx="30" ry="24" fill="${s.paws}"/>`);
      for (const dx of [-18, -6, 6, 18]) p.push(`<ellipse cx="${x + dx}" cy="352" rx="7" ry="13" fill="${s.paws}"/>`);
    }
  }
  return p.join('\n  ');
}

const svg = (body, extra = '') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">\n  ${extra}\n  ${body}\n</svg>\n`;

mkdirSync('game/public/art', { recursive: true });
for (const [id, s] of Object.entries(SPECIES)) {
  const disc = `<circle cx="256" cy="256" r="244" fill="${s.disc}"/><circle cx="256" cy="256" r="244" fill="url(#shade)"/>`;
  const defs = `<defs><radialGradient id="shade" cx="0.5" cy="0.3" r="0.8"><stop offset="0" stop-color="#fff" stop-opacity="0.16"/><stop offset="1" stop-color="#000" stop-opacity="0.45"/></radialGradient><clipPath id="round"><circle cx="256" cy="256" r="244"/></clipPath></defs>`;
  writeFileSync(`game/public/art/troupe_${id}.svg`, svg(`${disc}<g clip-path="url(#round)"><g transform="translate(256 270) scale(1.22) translate(-256 -262)">${face(s)}</g></g>`, defs));
}

const BG = `<defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f5a3c"/><stop offset="1" stop-color="#07140f"/></linearGradient>
    <clipPath id="tile"><rect width="512" height="512" rx="116"/></clipPath>
    <radialGradient id="moon" cx="0.5" cy="0.42" r="0.5"><stop offset="0" stop-color="#ffd76a" stop-opacity="0.55"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient>
  </defs>`;
const emperor = face(SPECIES.empereur);
writeFileSync('branding/logo.svg', svg(
  `<rect width="512" height="512" rx="116" fill="url(#bg)"/>
  <rect x="6" y="6" width="500" height="500" rx="110" fill="none" stroke="#2f7a52" stroke-width="3"/>
  <circle cx="256" cy="230" r="210" fill="url(#moon)"/>
  <g transform="translate(256 262) scale(1.12) translate(-256 -262)">${emperor}</g>`, BG));
// Adaptive-icon foreground: 108-unit grid, artwork inside the central 66 units.
writeFileSync('branding/logo-foreground.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="108" height="108">\n  <g transform="translate(54 56) scale(0.165) translate(-256 -262)">${emperor}</g>\n</svg>\n`);
console.log('portraits and logo written');
