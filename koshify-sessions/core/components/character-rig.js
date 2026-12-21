/**
 * Koshify Character Rig
 * Supports real PNG mascot assets (e.g. aarav.png, diya.png) with automatic
 * fallback to lightweight SVG character rigs. Zero story text inside /core.
 */
(function (global) {
  const PNG_CHARACTERS = new Set(['aarav', 'diya']);

  const PROFILES = {
    aarav: { label: 'Aarav', skin: '#F1C27D', hair: '#1A2536', shirt: '#166552', hairStyle: 'short' },
    diya: { label: 'Diya', skin: '#F4C79B', hair: '#2D1E17', shirt: '#E5A93B', hairStyle: 'long' },
    parent: { label: 'Parent', skin: '#E0AC69', hair: '#1F2937', shirt: '#1A2536', hairStyle: 'neat' },
    teacher: { label: 'Teacher', skin: '#E6B88A', hair: '#334155', shirt: '#24826B', hairStyle: 'bun' },
    riya: { label: 'Riya', skin: '#F4C79B', hair: '#1A2536', shirt: '#24826B', hairStyle: 'long' },
    kabir: { label: 'Kabir', skin: '#D9A066', hair: '#1A2536', shirt: '#E5A93B', hairStyle: 'short' },
    meera: { label: 'Meera', skin: '#F1C27D', hair: '#2D1E17', shirt: '#166552', hairStyle: 'bun' },
    default: { label: 'Guide', skin: '#E8BEAC', hair: '#1A2536', shirt: '#166552', hairStyle: 'short' }
  };

  function getEmotionMarkup(emotion) {
    switch (emotion) {
      case 'happy':
        return {
          brows: '<path d="M40 50 Q48 44 55 50" fill="none" stroke="#1A2536" stroke-width="2.5" stroke-linecap="round"/><path d="M65 50 Q72 44 80 50" fill="none" stroke="#1A2536" stroke-width="2.5" stroke-linecap="round"/>',
          eyes: '<circle cx="48" cy="57" r="3.4" fill="#1A2536"/><circle cx="72" cy="57" r="3.4" fill="#1A2536"/>',
          mouth: '<path d="M49 70 Q60 82 71 70" fill="none" stroke="#1A2536" stroke-width="3.2" stroke-linecap="round"/>',
          badge: ''
        };
      case 'confused':
        return {
          brows: '<path d="M40 51 Q48 45 55 52" fill="none" stroke="#1A2536" stroke-width="2.5" stroke-linecap="round"/><path d="M65 48 L79 52" fill="none" stroke="#1A2536" stroke-width="2.5" stroke-linecap="round"/>',
          eyes: '<circle cx="48" cy="58" r="3.2" fill="#1A2536"/><circle cx="72" cy="58" r="3.2" fill="#1A2536"/>',
          mouth: '<path d="M51 74 Q57 69 63 74 T72 72" fill="none" stroke="#1A2536" stroke-width="3" stroke-linecap="round"/>',
          badge: '<text x="96" y="34" font-size="22" font-weight="900" fill="#E5A93B">?</text>'
        };
      case 'thinking':
        return {
          brows: '<path d="M40 50 L55 50" fill="none" stroke="#1A2536" stroke-width="2.5" stroke-linecap="round"/><path d="M65 46 Q72 41 79 47" fill="none" stroke="#1A2536" stroke-width="2.5" stroke-linecap="round"/>',
          eyes: '<circle cx="50" cy="56" r="3.2" fill="#1A2536"/><circle cx="74" cy="56" r="3.2" fill="#1A2536"/>',
          mouth: '<line x1="53" y1="73" x2="67" y2="71" stroke="#1A2536" stroke-width="3" stroke-linecap="round"/>',
          badge: '<circle cx="93" cy="36" r="4" fill="#24826B"/><circle cx="101" cy="25" r="7" fill="#24826B" opacity="0.85"/>'
        };
      case 'shocked':
        return {
          brows: '<path d="M40 46 Q48 40 55 46" fill="none" stroke="#1A2536" stroke-width="2.5" stroke-linecap="round"/><path d="M65 46 Q72 40 80 46" fill="none" stroke="#1A2536" stroke-width="2.5" stroke-linecap="round"/>',
          eyes: '<circle cx="48" cy="57" r="4.6" fill="#FFFFFF" stroke="#1A2536" stroke-width="2"/><circle cx="48" cy="57" r="2.2" fill="#1A2536"/><circle cx="72" cy="57" r="4.6" fill="#FFFFFF" stroke="#1A2536" stroke-width="2"/><circle cx="72" cy="57" r="2.2" fill="#1A2536"/>',
          mouth: '<ellipse cx="60" cy="73" rx="6.5" ry="8" fill="#1A2536"/>',
          badge: '<text x="95" y="34" font-size="24" font-weight="900" fill="#DC2626">!</text>'
        };
      default:
        return {
          brows: '',
          eyes: '<circle cx="48" cy="57" r="3.2" fill="#1A2536"/><circle cx="72" cy="57" r="3.2" fill="#1A2536"/>',
          mouth: '<path d="M51 72 Q60 76 69 72" fill="none" stroke="#1A2536" stroke-width="3" stroke-linecap="round"/>',
          badge: ''
        };
    }
  }

  function getHairMarkup(style, color) {
    if (style === 'long') return `<path d="M26 56 C24 18 96 18 94 56 L98 92 H22 Z" fill="${color}"/>`;
    if (style === 'bun') return `<circle cx="60" cy="20" r="14" fill="${color}"/><path d="M29 52 C29 22 91 22 91 52 C79 38 41 38 29 52 Z" fill="${color}"/>`;
    if (style === 'neat') return `<path d="M30 50 C30 22 90 22 90 50 C80 34 40 34 30 50 Z" fill="${color}"/>`;
    return `<path d="M30 52 C28 20 92 20 90 52 C80 36 42 36 30 52 Z" fill="${color}"/>`;
  }

  function render(charConfig, coreBasePath = '../../../..') {
    const id = (charConfig.id || 'default').toLowerCase();
    const profile = PROFILES[id] || { ...PROFILES.default, label: charConfig.label || charConfig.id };
    const emotion = charConfig.emotion || 'happy';
    const position = ['left', 'center', 'right'].includes(charConfig.position) ? charConfig.position : 'center';

    const wrapper = document.createElement('div');
    wrapper.className = `k-char k-char-${position}`;
    wrapper.dataset.characterId = id;
    wrapper.dataset.emotion = emotion;

    const label = document.createElement('div');
    label.className = 'k-char-label';
    label.textContent = charConfig.label || profile.label;
    wrapper.appendChild(label);

    if (PNG_CHARACTERS.has(id)) {
      const img = document.createElement('img');
      img.className = 'k-char-img';
      img.src = `${coreBasePath}/assets/characters/${id}.png`;
      img.alt = label.textContent;
      img.style.borderRadius = '14px';
      wrapper.appendChild(img);
      return wrapper;
    }

    const face = getEmotionMarkup(emotion);
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 120 140');
    svg.setAttribute('class', 'k-char-img');
    svg.setAttribute('aria-label', `${label.textContent} (${emotion})`);
    svg.innerHTML = `
      <ellipse cx="60" cy="134" rx="34" ry="5" fill="rgba(0,0,0,0.28)"/>
      <path d="M22 134 C25 94 95 94 98 134 Z" fill="${profile.shirt}" stroke="#1A2536" stroke-width="3"/>
      <rect x="52" y="84" width="16" height="16" rx="6" fill="${profile.skin}"/>
      ${profile.hairStyle === 'long' ? getHairMarkup('long', profile.hair) : ''}
      <circle cx="60" cy="58" r="29" fill="${profile.skin}" stroke="#1A2536" stroke-width="3"/>
      ${profile.hairStyle !== 'long' ? getHairMarkup(profile.hairStyle, profile.hair) : ''}
      ${face.brows}${face.eyes}${face.mouth}${face.badge}
    `;
    wrapper.appendChild(svg);
    return wrapper;
  }

  global.KoshifyCharacterRig = { render, profiles: PROFILES, pngCharacters: PNG_CHARACTERS };
})(window);
