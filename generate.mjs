// Astral Age Sprint — "One Minute of Star Magic"
// Generates a 60s vertical (1080x1920, 12fps) 80s New Age space-magic video
// as pure SVG frames, rasterized with @resvg/resvg-js, piped as raw RGBA
// into ffmpeg (libx264 + AAC synth-pad audio). Everything original:
// no borrowed art, music, logos or characters.
//
// Usage:
//   node generate.mjs            # full render -> video.mp4 (needs audio.wav first)
//   node generate.mjs --sample N # render frame N to sample-N.png and exit
import { Resvg } from '@resvg/resvg-js';
import { spawn } from 'node:child_process';
import fs from 'node:fs';

const W = 1080, H = 1920, FPS = 12, DUR = 60, FRAMES = FPS * DUR;
const SHOT = 7.5; // seconds per shot, 8 shots

// ---------- helpers ----------
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Twinkling starfield. g = global seconds.
function stars(seed, count, g, maxR = 2.4) {
  const r = rng(seed);
  let s = '';
  for (let i = 0; i < count; i++) {
    const x = (r() * W).toFixed(1), y = (r() * H).toFixed(1);
    const rad = (0.5 + r() * maxR).toFixed(2);
    const ph = r() * Math.PI * 2;
    const op = (0.25 + 0.65 * (0.5 + 0.5 * Math.sin(g * 1.7 + ph))).toFixed(2);
    const c = r() < 0.12 ? '#ffd9ec' : r() < 0.24 ? '#bfefff' : '#ffffff';
    s += `<circle cx="${x}" cy="${y}" r="${rad}" fill="${c}" opacity="${op}"/>`;
  }
  return s;
}

// A soft nebula blob: radial gradient ellipse. id must be unique per frame.
function nebula(id, cx, cy, rx, ry, core, mid) {
  return `<radialGradient id="${id}" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="${core}" stop-opacity="0.85"/>
    <stop offset="45%" stop-color="${mid}" stop-opacity="0.45"/>
    <stop offset="100%" stop-color="${mid}" stop-opacity="0"/></radialGradient>`;
}

// Glowing sigil ring: circle + rune ticks + inner triangle.
function sigilRing(cx, cy, r, rot, color, op = 0.9) {
  let ticks = '';
  for (let k = 0; k < 24; k++) {
    const a = (k / 24) * Math.PI * 2;
    const len = k % 3 === 0 ? 26 : 12;
    const x1 = cx + Math.cos(a) * (r - 4), y1 = cy + Math.sin(a) * (r - 4);
    const x2 = cx + Math.cos(a) * (r - 4 - len), y2 = cy + Math.sin(a) * (r - 4 - len);
    ticks += `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${k % 3 === 0 ? 4 : 2}" opacity="${op}"/>`;
  }
  const t1 = `${cx},${cy - r * 0.55} ${cx + r * 0.48},${cy + r * 0.32} ${cx - r * 0.48},${cy + r * 0.32}`;
  return `<g transform="rotate(${rot} ${cx} ${cy})">
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${color}" stroke-width="3" opacity="${op}"/>
    <circle cx="${cx}" cy="${cy}" r="${r * 0.86}" fill="none" stroke="${color}" stroke-width="1.5" opacity="${op * 0.7}"/>
    ${ticks}
    <polygon points="${t1}" fill="none" stroke="${color}" stroke-width="2.5" opacity="${op * 0.85}"/>
    <circle cx="${cx}" cy="${cy}" r="${(r * 0.1).toFixed(1)}" fill="${color}" opacity="${op}"/>
  </g>`;
}

// The hooded traveller. (x, y) = ground point under the feet. s = scale.
// opts: { orb: 'staff' | 'raised' | null, rim: color }
function traveller(x, y, s, opts = {}) {
  const rim = opts.rim || '#7df9ff';
  let extra = '';
  if (opts.orb === 'staff') {
    extra = `<line x1="86" y1="-8" x2="98" y2="-330" stroke="#3a2b5c" stroke-width="7" stroke-linecap="round"/>
      <circle cx="100" cy="-348" r="34" fill="#7df9ff" opacity="0.25"/>
      <circle cx="100" cy="-348" r="15" fill="#d8fbff"/>`;
  } else if (opts.orb === 'raised') {
    extra = `<path d="M 38 -268 C 70 -300 100 -340 118 -378" fill="none" stroke="#0d0822" stroke-width="16" stroke-linecap="round"/>
      <circle cx="126" cy="-398" r="70" fill="#ffb347" opacity="0.3"/>
      <circle cx="126" cy="-398" r="46" fill="#ffcf7d" opacity="0.45"/>
      <circle cx="126" cy="-398" r="24" fill="#fff3d6"/>`;
  }
  return `<g transform="translate(${x} ${y}) scale(${s})">
    ${extra}
    <path d="M 0 -292 C -56 -272 -72 -200 -74 -118 L -80 0 L 80 0 L 74 -118 C 72 -200 56 -272 0 -292 Z" fill="#0d0822"/>
    <path d="M -40 -250 C -48 -170 -50 -80 -46 0 M 10 -270 C 4 -170 2 -80 6 0 M 48 -240 C 54 -160 56 -80 52 0" fill="none" stroke="#05030f" stroke-width="5" opacity="0.8"/>
    <path d="M 0 -402 C -38 -402 -54 -362 -50 -320 C -48 -294 -30 -278 0 -278 C 30 -278 48 -294 50 -320 C 54 -362 38 -402 0 -402 Z" fill="#0d0822"/>
    <ellipse cx="0" cy="-332" rx="21" ry="27" fill="#03020a"/>
    <circle cx="-8" cy="-334" r="2.6" fill="#8ff7ff" opacity="0.95"/>
    <circle cx="8" cy="-334" r="2.6" fill="#8ff7ff" opacity="0.95"/>
    <path d="M -70 -142 Q 0 -126 70 -142" fill="none" stroke="#ff7ad9" stroke-width="3.5" opacity="0.85"/>
    <circle cx="0" cy="-134" r="7" fill="#ff7ad9" opacity="0.9"/>
    <path d="M 50 -320 C 56 -280 72 -200 74 -118 L 80 0" fill="none" stroke="${rim}" stroke-width="4" opacity="0.6"/>
    <path d="M -50 -320 C -56 -280 -70 -200 -72 -118" fill="none" stroke="#ff7ad9" stroke-width="3" opacity="0.35"/>
  </g>`;
}

// Chrome planet with rings.
function chromePlanet(cx, cy, r, ringColor = '#ffd9ec') {
  return `<g>
    <defs><radialGradient id="planet" cx="35%" cy="30%" r="75%">
      <stop offset="0%" stop-color="#ffffff"/><stop offset="35%" stop-color="#c9d2ea"/>
      <stop offset="70%" stop-color="#7d8bb5"/><stop offset="100%" stop-color="#3c466e"/>
    </radialGradient></defs>
    <ellipse cx="${cx}" cy="${cy}" rx="${r * 1.9}" ry="${r * 0.42}" fill="none" stroke="${ringColor}" stroke-width="7" opacity="0.85" transform="rotate(-18 ${cx} ${cy})"/>
    <ellipse cx="${cx}" cy="${cy}" rx="${r * 1.55}" ry="${r * 0.34}" fill="none" stroke="#9beaff" stroke-width="3" opacity="0.6" transform="rotate(-18 ${cx} ${cy})"/>
    <circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#planet)"/>
    <ellipse cx="${cx - r * 0.3}" cy="${cy - r * 0.35}" rx="${r * 0.45}" ry="${r * 0.22}" fill="#ffffff" opacity="0.5"/>
  </g>`;
}

// Glowing crystal.
function crystal(x, yBase, h, w, c1, c2) {
  const id = `cr${x}_${h}`;
  return `<defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0">
    <stop offset="0%" stop-color="${c2}"/><stop offset="100%" stop-color="${c1}"/></linearGradient></defs>
  <polygon points="${x},${yBase} ${x - w / 2},${yBase} ${x},${yBase - h} ${x + w / 2},${yBase}" fill="url(#${id})" opacity="0.95"/>
  <polygon points="${x},${yBase} ${x},${yBase - h} ${x + w / 2},${yBase}" fill="#ffffff" opacity="0.22"/>
  <ellipse cx="${x}" cy="${yBase}" rx="${w * 0.9}" ry="14" fill="${c1}" opacity="0.35"/>`;
}

// Slow zoom + drift wrapper.
function frame(svgInner, t, drift = 0) {
  const s = 1.02 + 0.05 * t;
  const dx = drift * t;
  return `<g transform="translate(540 960) scale(${s.toFixed(4)}) translate(${-540 + dx} -960)">${svgInner}</g>`;
}

const SKY = (top, mid, bot) => `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0%" stop-color="${top}"/><stop offset="55%" stop-color="${mid}"/><stop offset="100%" stop-color="${bot}"/></linearGradient>`;

// ---------- the 8 shots ----------
function shot0(t, g) { // First meeting: traveller on the cliff under the nebula
  const drift = -30 * t;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${SKY('#160a33', '#241145', '#070312')}
  ${nebula('n1', 300, 420, 700, 500, '#ff5ea8', '#7b2ff7')}
  ${nebula('n2', 820, 1050, 640, 560, '#2ee6ff', '#2b4bff')}
  ${nebula('n3', 540, 1500, 560, 380, '#ffb347', '#b347ff')}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${frame(`<ellipse cx="300" cy="420" rx="700" ry="500" fill="url(#n1)"/>
  <ellipse cx="820" cy="1050" rx="640" ry="560" fill="url(#n2)"/>
  <ellipse cx="540" cy="1500" rx="560" ry="380" fill="url(#n3)"/>
  ${stars(11, 280, g)}
  ${chromePlanet(830, 430, 110)}
  ${sigilRing(300, 700, 150, g * 4, '#7df9ff', 0.85)}
  <ellipse cx="540" cy="1560" rx="620" ry="120" fill="#ff9ed2" opacity="0.14"/>
  <polygon points="0,1920 0,1690 260,1620 520,1660 760,1600 1080,1680 1080,1920" fill="#0a0618"/>
  <polygon points="0,1920 0,1780 400,1720 1080,1800 1080,1920" fill="#07040f"/>
  ${traveller(540, 1740, 1.15, { orb: 'staff' })}
  <ellipse cx="540" cy="1745" rx="180" ry="22" fill="#7df9ff" opacity="0.12"/>`, t, drift)}
  </svg>`;
}

function shot1(t, g) { // Nebula sea
  const sx = 1080 - t * 220; // shooting star sweeps
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${SKY('#0e0730', '#2a1050', '#05030f')}
  ${nebula('n1', 260, 500, 760, 560, '#ff5ea8', '#7b2ff7')}
  ${nebula('n2', 800, 1300, 700, 620, '#2ee6ff', '#2b4bff')}
  ${nebula('n3', 540, 300, 500, 320, '#ffb347', '#ff5ea8')}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${frame(`<ellipse cx="260" cy="500" rx="760" ry="560" fill="url(#n1)"/>
  <ellipse cx="800" cy="1300" rx="700" ry="620" fill="url(#n2)"/>
  <ellipse cx="540" cy="300" rx="500" ry="320" fill="url(#n3)"/>
  ${stars(23, 340, g)}
  ${chromePlanet(760, 980, 150)}
  <line x1="${sx}" y1="${420 + t * 60}" x2="${sx - 180}" y2="${420 + t * 60 - 90}" stroke="#ffffff" stroke-width="4" opacity="${0.9 - t * 0.5}"/>
  <circle cx="${sx}" cy="${420 + t * 60}" r="7" fill="#ffffff"/>
  <ellipse cx="540" cy="1880" rx="700" ry="90" fill="#2ee6ff" opacity="0.1"/>`, t, 40)}
  </svg>`;
}

function shot2(t, g) { // Chrome geometry
  const rot = t * 8;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${SKY('#1a0b2e', '#3d1150', '#08030f')}
  ${nebula('n1', 800, 350, 640, 480, '#ff5ea8', '#b347ff')}
  ${nebula('n2', 250, 1400, 600, 520, '#2ee6ff', '#2b4bff')}
  <linearGradient id="chrome" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0%" stop-color="#ffffff"/><stop offset="35%" stop-color="#c9d2ea"/>
    <stop offset="60%" stop-color="#8b96bd"/><stop offset="100%" stop-color="#e8ecff"/>
  </linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${frame(`<ellipse cx="800" cy="350" rx="640" ry="480" fill="url(#n1)"/>
  <ellipse cx="250" cy="1400" rx="600" ry="520" fill="url(#n2)"/>
  ${stars(37, 260, g)}
  <g transform="rotate(${rot.toFixed(2)} 540 900)">
    <ellipse cx="540" cy="900" rx="330" ry="110" fill="none" stroke="#7df9ff" stroke-width="4" opacity="0.8"/>
    <ellipse cx="540" cy="900" rx="250" ry="80" fill="none" stroke="#ff7ad9" stroke-width="2.5" opacity="0.7"/>
  </g>
  <g transform="rotate(${(rot * 0.5).toFixed(2)} 540 900)">
    <polygon points="540,560 800,900 540,1240 280,900" fill="url(#chrome)" opacity="0.95"/>
    <polygon points="540,560 800,900 540,900 280,900" fill="#ffffff" opacity="0.35"/>
    <polygon points="540,560 800,900 540,1240 280,900" fill="none" stroke="#7df9ff" stroke-width="4" opacity="0.9"/>
    <polygon points="540,760 660,900 540,1040 420,900" fill="none" stroke="#ff7ad9" stroke-width="3" opacity="0.9"/>
  </g>
  ${sigilRing(540, 900, 420, -g * 3, '#ffd9ec', 0.55)}
  <polygon points="300,1500 380,1500 340,1380" fill="url(#chrome)" opacity="0.85"/>
  <polygon points="760,1620 830,1620 795,1520" fill="url(#chrome)" opacity="0.8"/>
  <ellipse cx="540" cy="1880" rx="600" ry="70" fill="#ff5ea8" opacity="0.12"/>`, t, -30)}
  </svg>`;
}

function shot3(t, g) { // Crystal grove
  const tx = 380 + t * 90; // traveller walks right
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${SKY('#12082e', '#2c1150', '#060312')}
  ${nebula('n1', 540, 320, 700, 420, '#b347ff', '#7b2ff7')}
  ${nebula('n2', 200, 1200, 500, 420, '#2ee6ff', '#2b4bff')}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${frame(`<ellipse cx="540" cy="320" rx="700" ry="420" fill="url(#n1)"/>
  <ellipse cx="200" cy="1200" rx="500" ry="420" fill="url(#n2)"/>
  ${stars(51, 240, g)}
  <ellipse cx="540" cy="400" rx="260" ry="90" fill="#ff9ed2" opacity="0.2"/>
  ${sigilRing(830, 720, 120, g * 6, '#ffd9ec', 0.7)}
  <polygon points="300,${(760 + Math.sin(g * 0.8) * 14).toFixed(0)} 344,${(830 + Math.sin(g * 0.8) * 14).toFixed(0)} 300,${(900 + Math.sin(g * 0.8) * 14).toFixed(0)} 256,${(830 + Math.sin(g * 0.8) * 14).toFixed(0)}" fill="#7df9ff" opacity="0.55"/>
  <polygon points="880,${(1020 - Math.sin(g * 0.7) * 12).toFixed(0)} 916,${(1076 - Math.sin(g * 0.7) * 12).toFixed(0)} 880,${(1132 - Math.sin(g * 0.7) * 12).toFixed(0)} 844,${(1076 - Math.sin(g * 0.7) * 12).toFixed(0)}" fill="#ff7ad9" opacity="0.5"/>
  ${crystal(180, 1750, 620, 170, '#7df9ff', '#2b4bff')}
  ${crystal(420, 1780, 420, 130, '#ff7ad9', '#7b2ff7')}
  ${crystal(660, 1760, 540, 150, '#b8fff0', '#2ee6ff')}
  ${crystal(880, 1780, 380, 120, '#ffb347', '#ff5ea8')}
  ${crystal(60, 1800, 300, 110, '#7df9ff', '#2b4bff')}
  ${crystal(1010, 1800, 330, 120, '#ff7ad9', '#7b2ff7')}
  <polygon points="0,1920 0,1760 1080,1780 1080,1920" fill="#08040f"/>
  ${traveller(tx, 1810, 0.8, { rim: '#b8fff0' })}
  <circle cx="${(300 + t * 40).toFixed(0)}" cy="900" r="5" fill="#ffe9a8" opacity="0.9"/>
  <circle cx="${(760 - t * 50).toFixed(0)}" cy="1100" r="4" fill="#8ff7ff" opacity="0.85"/>
  <circle cx="540" cy="${(700 + Math.sin(g) * 30).toFixed(0)}" r="4" fill="#ffd9ec" opacity="0.8"/>`, t, 20)}
  </svg>`;
}

function shot4(t, g) { // Sigil portal
  const rise = t * 260;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${SKY('#160a33', '#33135c', '#070312')}
  ${nebula('n1', 540, 300, 680, 420, '#ff5ea8', '#7b2ff7')}
  ${nebula('n2', 150, 1500, 520, 460, '#2ee6ff', '#2b4bff')}
  <radialGradient id="beam" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#bfefff" stop-opacity="0.55"/><stop offset="100%" stop-color="#7df9ff" stop-opacity="0"/>
  </radialGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${frame(`<ellipse cx="540" cy="300" rx="680" ry="420" fill="url(#n1)"/>
  <ellipse cx="150" cy="1500" rx="520" ry="460" fill="url(#n2)"/>
  ${stars(67, 250, g)}
  <polygon points="440,880 640,880 700,1720 380,1720" fill="url(#beam)" opacity="0.7"/>
  ${sigilRing(540, 830, 360, g * 5, '#7df9ff', 0.95)}
  ${sigilRing(540, 830, 280, -g * 7, '#ff7ad9', 0.8)}
  <circle cx="540" cy="830" r="180" fill="#7df9ff" opacity="0.12"/>
  <circle cx="540" cy="830" r="120" fill="#d8fbff" opacity="0.18"/>
  <circle cx="430" cy="${(1500 - rise).toFixed(0)}" r="5" fill="#8ff7ff" opacity="0.9"/>
  <circle cx="640" cy="${(1600 - rise * 0.8).toFixed(0)}" r="4" fill="#ffd9ec" opacity="0.85"/>
  <circle cx="540" cy="${(1700 - rise * 1.1).toFixed(0)}" r="6" fill="#ffffff" opacity="0.9"/>
  <polygon points="0,1920 0,1760 1080,1780 1080,1920" fill="#08040f"/>
  ${traveller(540, 1800, 1.0, { rim: '#7df9ff' })}`, t, 0)}
  </svg>`;
}

function shot5(t, g) { // Chrome spires
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${SKY('#1c0b30', '#4a1558', '#0a0412')}
  ${nebula('n1', 850, 300, 620, 420, '#ff5ea8', '#b347ff')}
  ${nebula('n2', 200, 900, 560, 480, '#2ee6ff', '#2b4bff')}
  <linearGradient id="tower" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0%" stop-color="#dfe6ff"/><stop offset="45%" stop-color="#7d8cb8"/><stop offset="100%" stop-color="#232c4d"/>
  </linearGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${frame(`<ellipse cx="850" cy="300" rx="620" ry="420" fill="url(#n1)"/>
  <ellipse cx="200" cy="900" rx="560" ry="480" fill="url(#n2)"/>
  ${stars(83, 250, g)}
  <ellipse cx="540" cy="1450" rx="700" ry="130" fill="#ff9ed2" opacity="0.18"/>
  <g>
    <polygon points="90,1500 190,1500 182,980 98,980" fill="url(#tower)"/>
    <polygon points="230,1500 360,1500 348,760 242,760" fill="url(#tower)"/>
    <polygon points="420,1500 590,1500 572,620 438,620" fill="url(#tower)"/>
    <polygon points="650,1500 790,1500 778,900 662,900" fill="url(#tower)"/>
    <polygon points="840,1500 990,1500 978,1040 852,1040" fill="url(#tower)"/>
    <polygon points="242,760 348,760 295,640" fill="url(#tower)"/>
    <polygon points="438,620 572,620 505,480" fill="url(#tower)"/>
    <line x1="182" y1="980" x2="190" y2="1500" stroke="#ffffff" stroke-width="3" opacity="0.5"/>
    <line x1="348" y1="760" x2="360" y2="1500" stroke="#ffffff" stroke-width="3" opacity="0.5"/>
    <line x1="572" y1="620" x2="590" y2="1500" stroke="#ffffff" stroke-width="3" opacity="0.5"/>
    <line x1="778" y1="900" x2="790" y2="1500" stroke="#ffffff" stroke-width="3" opacity="0.5"/>
    <line x1="978" y1="1040" x2="990" y2="1500" stroke="#ffffff" stroke-width="3" opacity="0.5"/>
    <line x1="98" y1="1150" x2="182" y2="1150" stroke="#ff7ad9" stroke-width="4" opacity="0.8"/>
    <line x1="242" y1="1000" x2="348" y2="1000" stroke="#7df9ff" stroke-width="4" opacity="0.8"/>
    <line x1="438" y1="850" x2="572" y2="850" stroke="#ff7ad9" stroke-width="4" opacity="0.8"/>
    <line x1="662" y1="1120" x2="778" y2="1120" stroke="#7df9ff" stroke-width="4" opacity="0.8"/>
    <line x1="852" y1="1240" x2="978" y2="1240" stroke="#ff7ad9" stroke-width="4" opacity="0.8"/>
  </g>
  <g fill="#ffe9a8" opacity="0.9">
    <circle cx="150" cy="1000" r="4"/><circle cx="300" cy="850" r="4"/><circle cx="500" cy="700" r="4"/>
    <circle cx="720" cy="950" r="4"/><circle cx="910" cy="1120" r="4"/><circle cx="330" cy="1150" r="4"/>
    <circle cx="520" cy="950" r="4"/><circle cx="170" cy="1250" r="4"/>
  </g>
  <g fill="#8ff7ff" opacity="0.85">
    <circle cx="180" cy="1100" r="3"/><circle cx="350" cy="950" r="3"/><circle cx="540" cy="820" r="3"/>
    <circle cx="760" cy="1050" r="3"/><circle cx="940" cy="1220" r="3"/>
  </g>
  <circle cx="${(820 + Math.sin(g * 0.5) * 24).toFixed(0)}" cy="${(560 + Math.cos(g * 0.4) * 16).toFixed(0)}" r="26" fill="#d8fbff" opacity="0.9"/>
  <circle cx="${(820 + Math.sin(g * 0.5) * 24).toFixed(0)}" cy="${(560 + Math.cos(g * 0.4) * 16).toFixed(0)}" r="52" fill="#7df9ff" opacity="0.25"/>
  <polygon points="0,1920 0,1500 1080,1520 1080,1920" fill="#0a0512"/>
  ${traveller(300, 1560, 0.7, { rim: '#ffd9ec' })}`, t, -25)}
  </svg>`;
}

function shot6(t, g) { // Star map
  const r = rng(99);
  let cons = '';
  const pts = [];
  for (let i = 0; i < 9; i++) pts.push([120 + r() * 840, 200 + r() * 1100]);
  for (let i = 0; i < pts.length - 1; i++) {
    cons += `<line x1="${pts[i][0].toFixed(0)}" y1="${pts[i][1].toFixed(0)}" x2="${pts[i + 1][0].toFixed(0)}" y2="${pts[i + 1][1].toFixed(0)}" stroke="#8ff7ff" stroke-width="2" opacity="0.55"/>`;
  }
  pts.forEach(([x, y]) => { cons += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="7" fill="#ffffff"/><circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="14" fill="#8ff7ff" opacity="0.3"/>`; });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${SKY('#0a0626', '#1d0f42', '#04020c')}
  ${nebula('n1', 700, 400, 600, 420, '#b347ff', '#2b4bff')}
  ${nebula('n2', 250, 1300, 540, 440, '#2ee6ff', '#2b4bff')}
  </defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${frame(`<ellipse cx="700" cy="400" rx="600" ry="420" fill="url(#n1)"/>
  <ellipse cx="250" cy="1300" rx="540" ry="440" fill="url(#n2)"/>
  ${stars(101, 320, g)}
  <circle cx="840" cy="330" r="130" fill="#fff8e6" opacity="0.95"/>
  <circle cx="790" cy="300" r="120" fill="#0a0626" opacity="0.9"/>
  ${cons}
  ${sigilRing(300, 900, 130, g * 6, '#ffd9ec', 0.7)}
  ${sigilRing(820, 1200, 100, -g * 5, '#7df9ff', 0.7)}
  <polygon points="0,1920 0,1700 1080,1720 1080,1920" fill="#07040f"/>
  ${traveller(700, 1780, 0.9, { rim: '#8ff7ff' })}`, t, 25)}
  </svg>`;
}

function shot7(t, g) { // Remembered: the traveller returns, orb aloft
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>${SKY('#160a33', '#2c1250', '#070312')}
  ${nebula('n1', 300, 420, 720, 520, '#ff5ea8', '#7b2ff7')}
  ${nebula('n2', 820, 1050, 660, 580, '#2ee6ff', '#2b4bff')}
  ${nebula('n3', 540, 1500, 580, 400, '#ffb347', '#b347ff')}
  <radialGradient id="orbGlow" cx="50%" cy="50%" r="50%">
    <stop offset="0%" stop-color="#fff3d6" stop-opacity="0.9"/><stop offset="40%" stop-color="#ffcf7d" stop-opacity="0.45"/><stop offset="100%" stop-color="#ffcf7d" stop-opacity="0"/>
  </radialGradient></defs>
  <rect width="${W}" height="${H}" fill="url(#sky)"/>
  ${frame(`<ellipse cx="300" cy="420" rx="720" ry="520" fill="url(#n1)"/>
  <ellipse cx="820" cy="1050" rx="660" ry="580" fill="url(#n2)"/>
  <ellipse cx="540" cy="1500" rx="580" ry="400" fill="url(#n3)"/>
  ${stars(11, 320, g)}
  ${chromePlanet(830, 430, 110)}
  ${sigilRing(300, 700, 150, g * 4, '#7df9ff', 0.95)}
  <ellipse cx="540" cy="1560" rx="620" ry="120" fill="#ff9ed2" opacity="0.16"/>
  <circle cx="666" cy="1286" r="260" fill="url(#orbGlow)"/>
  <polygon points="0,1920 0,1690 260,1620 520,1660 760,1600 1080,1680 1080,1920" fill="#0a0618"/>
  <polygon points="0,1920 0,1780 400,1720 1080,1800 1080,1920" fill="#07040f"/>
  ${traveller(540, 1740, 1.15, { orb: 'raised', rim: '#ffcf7d' })}
  <ellipse cx="540" cy="1745" rx="180" ry="22" fill="#ffcf7d" opacity="0.18"/>`, t, -30)}
  </svg>`;
}

const SHOTS = [shot0, shot1, shot2, shot3, shot4, shot5, shot6, shot7];

function svgForFrame(i) {
  const g = i / FPS;
  const shotIdx = Math.min(7, Math.floor(g / SHOT));
  const t = (g - shotIdx * SHOT) / SHOT;
  return SHOTS[shotIdx](t, g);
}

async function renderFrame(i) {
  const svg = svgForFrame(i);
  const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: W } });
  return resvg.render();
}

// ---------- main ----------
const args = process.argv.slice(2);
if (args[0] === '--sample') {
  const i = parseInt(args[1], 10);
  const out = args[2] || `sample-${i}.png`;
  const rendered = await renderFrame(i);
  fs.writeFileSync(out, rendered.asPng());
  console.log(`wrote ${out} (frame ${i}, t=${(i / FPS).toFixed(2)}s)`);
  process.exit(0);
}

if (!fs.existsSync('audio.wav')) {
  console.error('audio.wav missing — run build.sh first (it generates the synth pad).');
  process.exit(1);
}

const ff = spawn('ffmpeg', ['-y', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
  '-i', 'audio.wav', '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', '-shortest', 'video.mp4'], { stdio: ['pipe', 'inherit', 'inherit'] });
ff.on('error', (e) => { console.error('ffmpeg spawn failed:', e.message); process.exit(1); });

const STILL_FRAMES = new Set([45, 135, 225, 315, 405, 495, 585, 675]);
const t0 = Date.now();
for (let i = 0; i < FRAMES; i++) {
  const rendered = await renderFrame(i);
  if (STILL_FRAMES.has(i)) fs.writeFileSync(`still-check-${i}.png`, rendered.asPng());
  const ok = ff.stdin.write(Buffer.from(rendered.pixels));
  if (!ok) await new Promise((res) => ff.stdin.once('drain', res));
  if (i % 60 === 0) console.log(`frame ${i}/${FRAMES} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
}
ff.stdin.end();
await new Promise((res, rej) => { ff.on('close', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))); });
console.log(`done: ${FRAMES} frames in ${((Date.now() - t0) / 1000).toFixed(0)}s -> video.mp4`);
