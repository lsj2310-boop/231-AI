// 231 AI — 귀여운 동물 친구들 (직접 그린 SVG)
(function (root) {
  let seq = 0;
  const uid = () => 'a' + (++seq) + Math.random().toString(36).slice(2, 6);

  const eyes = (lx, rx, y, r = 5.6) => `
    <g class="eyes" style="transform-origin:60px ${y}px">
      <circle cx="${lx}" cy="${y}" r="${r}" fill="#2A2420"/><circle cx="${rx}" cy="${y}" r="${r}" fill="#2A2420"/>
      <circle cx="${lx + 1.9}" cy="${y - 2}" r="${r * 0.34}" fill="#fff"/><circle cx="${rx + 1.9}" cy="${y - 2}" r="${r * 0.34}" fill="#fff"/>
    </g>`;
  const blush = (y, c = '#F59E9E') => `
    <ellipse cx="34" cy="${y}" rx="7.5" ry="4.6" fill="${c}" opacity=".55"/>
    <ellipse cx="86" cy="${y}" rx="7.5" ry="4.6" fill="${c}" opacity=".55"/>`;

  // 삼일이 (강아지) — 메인 친구
  function puppyHead() {
    return `
      <ellipse cx="22" cy="58" rx="14" ry="26" fill="#B9794A" transform="rotate(18 22 58)"/>
      <ellipse cx="98" cy="58" rx="14" ry="26" fill="#B9794A" transform="rotate(-18 98 58)"/>
      <circle cx="60" cy="64" r="41" fill="#F8E6C8"/>
      <ellipse cx="78" cy="58" rx="15" ry="13" fill="#EDCB9C" opacity=".9"/>
      <path d="M50 26 q10 -9 20 0" stroke="#EDCB9C" stroke-width="7" fill="none" stroke-linecap="round"/>
      ${eyes(46, 76, 62)}
      <ellipse cx="61" cy="82" rx="17" ry="12.5" fill="#FFF7EA"/>
      <ellipse cx="61" cy="75.5" rx="6.6" ry="4.8" fill="#2A2420"/>
      <ellipse cx="59.2" cy="74.2" rx="2" ry="1.2" fill="#fff" opacity=".7"/>
      <path d="M61 80 v3.5 M61 83.5 q-5 5 -9 1 M61 83.5 q5 5 9 1" stroke="#2A2420" stroke-width="2.2" fill="none" stroke-linecap="round"/>
      <path class="tongue" d="M57.5 87 q3.5 7 7 0 z" fill="#F27A86"/>
      ${blush(80)}`;
  }

  function puppy() {
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="animal puppy">${puppyHead()}</svg>`;
  }

  // 바탕화면용 전신 강아지
  function puppyBody() {
    return `<svg viewBox="0 0 160 176" xmlns="http://www.w3.org/2000/svg" class="animal puppy-body">
      <g class="tail" style="transform-origin:118px 140px">
        <path d="M116 142 q26 -6 24 -32 q-1 -6 -6 -4 q0 22 -22 28 z" fill="#B9794A"/>
      </g>
      <ellipse cx="80" cy="140" rx="42" ry="30" fill="#F8E6C8"/>
      <ellipse cx="80" cy="146" rx="24" ry="20" fill="#FFF7EA"/>
      <ellipse cx="58" cy="166" rx="14" ry="8" fill="#F8E6C8"/>
      <ellipse cx="102" cy="166" rx="14" ry="8" fill="#F8E6C8"/>
      <path d="M54 164 v4 M58 164 v5 M62 164 v4 M98 164 v4 M102 164 v5 M106 164 v4" stroke="#D9B98C" stroke-width="1.6" stroke-linecap="round"/>
      <path d="M50 108 q30 14 60 0" stroke="#F2A93B" stroke-width="7" fill="none" stroke-linecap="round"/>
      <circle cx="80" cy="117" r="7.5" fill="#FFD166" stroke="#E0A323" stroke-width="1.5"/>
      <text x="80" y="119.8" font-size="6.6" font-weight="800" text-anchor="middle" fill="#8A5A00" font-family="Segoe UI, sans-serif">231</text>
      <g class="head" style="transform-origin:80px 100px"><g transform="translate(20 -6)">${puppyHead()}</g></g>
    </svg>`;
  }

  // Claude — 냥이
  function cat() {
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="animal cat">
      <path d="M22 50 L28 12 L54 34 Z" fill="#E98A5F" stroke="#E98A5F" stroke-width="6" stroke-linejoin="round"/>
      <path d="M98 50 L92 12 L66 34 Z" fill="#E98A5F" stroke="#E98A5F" stroke-width="6" stroke-linejoin="round"/>
      <path d="M30 40 L32 22 L45 33 Z" fill="#F6B7A8"/><path d="M90 40 L88 22 L75 33 Z" fill="#F6B7A8"/>
      <circle cx="60" cy="66" r="40" fill="#EF9A6F"/>
      <path d="M52 30 v9 M60 28 v11 M68 30 v9" stroke="#D07148" stroke-width="4" stroke-linecap="round"/>
      <ellipse cx="60" cy="84" rx="21" ry="15" fill="#FFE9DC"/>
      ${eyes(45, 75, 64)}
      <path d="M56.5 77 h7 l-3.5 4 z" fill="#E86A7A" stroke="#E86A7A" stroke-width="2" stroke-linejoin="round"/>
      <path d="M60 81 v2.5 M60 83.5 q-4 4.5 -8 1 M60 83.5 q4 4.5 8 1" stroke="#5A3A2E" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M38 80 l-16 -3 M38 85 l-16 2 M82 80 l16 -3 M82 85 l16 2" stroke="#8B5A45" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>
      ${blush(77)}
    </svg>`;
  }

  // ChatGPT — 펭귄
  function penguin() {
    const g = uid();
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="animal penguin">
      <circle cx="60" cy="64" r="42" fill="#2E3D45"/>
      <path d="M60 46 C46 30 22 44 28 70 C32 92 50 102 60 102 C70 102 88 92 92 70 C98 44 74 30 60 46 Z" fill="#FBFBF8"/>
      <path d="M24 40 Q60 6 96 40 Q78 30 60 30 Q42 30 24 40 Z" fill="#10A37F"/>
      <circle cx="60" cy="14" r="7" fill="#7EDDC0"/>
      <path d="M22 42 Q60 22 98 42" stroke="#0C8667" stroke-width="5" fill="none" stroke-linecap="round"/>
      ${eyes(46, 74, 64)}
      <path d="M52 74 Q60 70 68 74 Q60 84 52 74 Z" fill="#F6A623" stroke="#E08E10" stroke-width="1.4" stroke-linejoin="round"/>
      ${blush(80, '#F7A0A0')}
    </svg>`;
  }

  // Gemini — 토끼
  function rabbit() {
    const g = uid();
    return `<svg viewBox="0 0 120 120" xmlns="http://www.w3.org/2000/svg" class="animal rabbit">
      <defs><linearGradient id="${g}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6FA3FF"/><stop offset="1" stop-color="#B07CF6"/></linearGradient></defs>
      <g transform="translate(2.4 6) scale(.96)">
      <ellipse cx="42" cy="26" rx="11" ry="28" fill="#FFFFFF" stroke="#E2E4F4" stroke-width="2" transform="rotate(-10 42 26)"/>
      <ellipse cx="78" cy="26" rx="11" ry="28" fill="#FFFFFF" stroke="#E2E4F4" stroke-width="2" transform="rotate(10 78 26)"/>
      <ellipse cx="42" cy="28" rx="5" ry="19" fill="url(#${g})" opacity=".85" transform="rotate(-10 42 28)"/>
      <ellipse cx="78" cy="28" rx="5" ry="19" fill="url(#${g})" opacity=".85" transform="rotate(10 78 28)"/>
      <circle cx="60" cy="70" r="38" fill="#FDFCFF" stroke="#E6E6F5" stroke-width="2"/>
      ${eyes(46, 74, 68)}
      <path d="M57 79 q3 -2.5 6 0 q-3 4 -6 0 z" fill="#F38BA8"/>
      <path d="M60 81 v3 M60 84 q-4 4 -7 0.5 M60 84 q4 4 7 0.5" stroke="#6B5A7A" stroke-width="2" fill="none" stroke-linecap="round"/>
      ${blush(82, '#F7A6C4')}
      <path d="M98 34 Q99.5 42 106 44 Q99.5 46 98 54 Q96.5 46 90 44 Q96.5 42 98 34 Z" fill="url(#${g})"/>
      </g>
    </svg>`;
  }

  const AVATARS = { claude: cat, chatgpt: penguin, gemini: rabbit, buddy: puppy };
  const api = { puppy, puppyBody, cat, penguin, rabbit, avatar: id => (AVATARS[id] || puppy)() };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Animals = api;
})(typeof window !== 'undefined' ? window : globalThis);
