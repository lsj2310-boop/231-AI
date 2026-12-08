const fs = require('fs'), path = require('path');
const { Resvg } = require('@resvg/resvg-js');
const pngToIco = require('png-to-ico').default || require('png-to-ico');
const A = require('../src/ui/animals.js');
const head = A.puppy().replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FFD27A"/><stop offset="1" stop-color="#F29A3A"/></linearGradient></defs>
<rect x="8" y="8" width="240" height="240" rx="60" fill="url(#bg)"/>
<g transform="translate(20 14) scale(1.8)">${head}</g>
<g transform="translate(176 196)"><rect x="-40" y="-20" width="80" height="40" rx="20" fill="#fff"/><text x="0" y="10" font-family="Arial, sans-serif" font-weight="900" font-size="28" text-anchor="middle" fill="#D9761F">231</text></g>
</svg>`;
const out = path.join(__dirname, '..', 'src', 'assets');
fs.writeFileSync(path.join(out, 'icon.svg'), svg);
const sizes = [16, 24, 32, 48, 64, 128, 256];
const pngs = sizes.map(s => new Resvg(svg, { fitTo: { mode: 'width', value: s }, font: { loadSystemFonts: true } }).render().asPng());
fs.writeFileSync(path.join(out, 'icon.png'), pngs[pngs.length - 1]);
pngToIco(pngs).then(buf => { fs.writeFileSync(path.join(out, 'icon.ico'), buf); fs.writeFileSync(path.join(__dirname, 'icon.ico'), buf); console.log('icons ok', buf.length); });
