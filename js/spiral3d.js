(() => {
  'use strict';

  const CARDS_DATA = [
    {
      href: 'login.html',
      index: '01 · PORTAL LOGIN',
      title: 'Portal Login',
      desc: 'Sign in to your Student or Parent Portal with your school-issued ID.',
      cta: 'Open Portal →',
      tint: '#855812',
      accent: '#E5A93B',
    },
    {
      href: 'vision.html',
      index: '02 · VISION',
      title: 'Vision & Impact',
      desc: 'Turning everyday cashless moments into lifelong financial wisdom.',
      cta: 'Explore Vision →',
      tint: '#166552',
      accent: '#34D399',
    },
    {
      href: 'koshai.html',
      index: '03 · KOSHAI',
      title: 'KoshAI',
      desc: 'Your interactive AI mentor guiding students through real-world money choices.',
      cta: 'Meet KoshAI →',
      tint: '#855812',
      accent: '#E5A93B',
    },
    {
      href: 'choose.html',
      index: '04 · WHY KOSHIFY',
      title: 'Why Choose Koshify?',
      desc: 'A 15-minute daily school habit built for clarity, retention, and real life.',
      cta: 'See Why →',
      tint: '#155E50',
      accent: '#2DD4BF',
    },
    {
      href: 'curriculum.html',
      index: '05 · CURRICULUM',
      title: 'K–12 Curriculum',
      desc: '114 age-appropriate units across Classes 1 to 12.',
      cta: 'View Curriculum →',
      tint: '#166552',
      accent: '#6EE7B7',
    },
    {
      href: 'contact.html',
      index: '06 · CONTACT',
      title: 'Contact Us',
      desc: 'Bring Koshify to your school, educators, and parent community.',
      cta: 'Get in Touch →',
      tint: '#1A2536',
      accent: '#E5A93B',
    },
  ];

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function makeCardTexture(card) {
    const w = 1024;
    const h = 620;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');

    ctx.clearRect(0, 0, w, h);

    // Index label
    ctx.font = '600 24px "DM Mono", monospace';
    ctx.fillStyle = card.accent;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(card.index, 68, 64);

    // Accent dot
    ctx.fillStyle = card.accent;
    ctx.beginPath();
    ctx.arc(w - 76, 76, 11, 0, Math.PI * 2);
    ctx.fill();

    // Title
    ctx.font = '700 66px "Fredoka", sans-serif';
    ctx.fillStyle = '#F8F7F4';
    ctx.fillText(card.title, 68, 134);

    // Wrapped description
    ctx.font = '400 30px "Inter", sans-serif';
    ctx.fillStyle = 'rgba(248, 247, 244, 0.86)';
    const words = card.desc.split(' ');
    const lines = [];
    let cur = '';
    for (const word of words) {
      const test = cur ? `${cur} ${word}` : word;
      if (ctx.measureText(test).width > w - 136 && cur) {
        lines.push(cur);
        cur = word;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    lines.forEach((line, idx) => {
      ctx.fillText(line, 68, 242 + idx * 44);
    });

    // CTA Pill
    ctx.font = '700 26px "Plus Jakarta Sans", sans-serif';
    const ctaW = ctx.measureText(card.cta).width + 64;
    const ctaH = 62;
    const ctaX = 68;
    const ctaY = h - 122;

    ctx.fillStyle = card.accent;
    ctx.beginPath();
    ctx.roundRect(ctaX, ctaY, ctaW, ctaH, 31);
    ctx.fill();

    ctx.fillStyle = '#0B1411';
    ctx.textBaseline = 'middle';
    ctx.fillText(card.cta, ctaX + 32, ctaY + ctaH / 2 + 1);

    const tex = new THREE.CanvasTexture(canvas);
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }

  function createRoundedRectGeometry(width, height, radius) {
    const shape = new THREE.Shape();
    const x = -width / 2;
    const y = -height / 2;
    shape.moveTo(x + radius, y);
    shape.lineTo(x + width - radius, y);
    shape.quadraticCurveTo(x + width, y, x + width, y + radius);
    shape.lineTo(x + width, y + height - radius);
    shape.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
    shape.lineTo(x + radius, y + height);
    shape.quadraticCurveTo(x, y + height, x, y + height - radius);
    shape.lineTo(x, y + radius);
    shape.quadraticCurveTo(x, y, x + radius, y);

    const geom = new THREE.ShapeGeometry(shape, 16);
    const pos = geom.attributes.position;
    const uvs = new Float32Array(pos.count * 2);
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2 + 0] = (pos.getX(i) + width / 2) / width;
      uvs[i * 2 + 1] = (pos.getY(i) + height / 2) / height;
    }
    geom.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    return geom;
  }

  function createVertebraGeometry() {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0.42);
    shape.quadraticCurveTo(0.32, 0.36, 0.44, 0.16);
    shape.lineTo(1.18, 0.24);
    shape.quadraticCurveTo(1.32, 0.14, 1.05, -0.06);
    shape.lineTo(0.42, -0.18);
    shape.quadraticCurveTo(0.24, -0.44, 0, -0.52);
    shape.quadraticCurveTo(-0.24, -0.44, -0.42, -0.18);
    shape.lineTo(-1.05, -0.06);
    shape.quadraticCurveTo(-1.32, 0.14, -1.18, 0.24);
    shape.lineTo(-0.44, 0.16);
    shape.quadraticCurveTo(-0.32, 0.36, 0, 0.42);

    const extrude = new THREE.ExtrudeGeometry(shape, {
      depth: 0.20,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.05,
      bevelThickness: 0.05,
    });
    extrude.center();
    extrude.rotateX(Math.PI / 2);
    return extrude;
  }

  function buildEnvMap(renderer) {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x0b1a16);

    const lightPanels = [
      { pos: [6, 5, 4], color: 0x34d399, scale: [7, 7, 1] },
      { pos: [-6, -2, 4], color: 0xe5a93b, scale: [6, 6, 1] },
      { pos: [0, 8, -4], color: 0x6ee7b7, scale: [9, 5, 1] },
      { pos: [-4, 4, -5], color: 0x24826b, scale: [7, 7, 1] },
    ];

    lightPanels.forEach((p) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(p.scale[0], p.scale[1]),
        new THREE.MeshBasicMaterial({ color: p.color, side: THREE.DoubleSide })
      );
      m.position.set(...p.pos);
      m.lookAt(0, 0, 0);
      envScene.add(m);
    });

    const rt = pmrem.fromScene(envScene, 0.04);
    pmrem.dispose();
    return rt.texture;
  }

  function initSpiral3D() {
    if (typeof THREE === 'undefined') return;
    const section = document.getElementById('spiral-section');
    const sticky = document.getElementById('spiral-sticky');
    const canvas = document.getElementById('spiral-canvas');
    if (!section || !sticky || !canvas) return;

    const isMobile = window.innerWidth < 768;
    const renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x060f0d, 0.042);

    const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.1, 60);
    camera.position.set(0, 0, isMobile ? 11.5 : 9.4);

    // 0. CINEMATIC GLSL VOLUMETRIC AURORA / NEBULA BACKDROP (replaces Blender primitives)
    const bgPlaneGeom = new THREE.PlaneGeometry(46, 28);
    const bgPlaneMat = new THREE.ShaderMaterial({
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uScroll: { value: 0 },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uScroll;
        varying vec2 vUv;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }
        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
            f.y
          );
        }
        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p *= 2.02;
            a *= 0.5;
          }
          return v;
        }

        void main() {
          vec2 uv = vUv;
          float t = uTime * 0.08 + uScroll * 0.6;
          float n1 = fbm(uv * 2.6 + vec2(t, -t * 0.6));
          float n2 = fbm(uv * 3.8 - vec2(t * 0.7, t * 0.5) + n1 * 0.8);

          vec3 baseDark = vec3(0.025, 0.062, 0.055);
          vec3 deepInk = vec3(0.08, 0.12, 0.19);
          vec3 emeraldMist = vec3(0.086, 0.396, 0.322);
          vec3 goldMist = vec3(0.75, 0.52, 0.16);

          vec3 col = mix(baseDark, deepInk, smoothstep(0.0, 1.0, 1.0 - uv.y * 0.85 + uv.x * 0.3));
          col += emeraldMist * smoothstep(0.32, 0.82, n1) * 0.38;
          col += goldMist * smoothstep(0.54, 0.92, n2) * 0.16;

          // Subtle soft spotlight behind spine
          float spineGlow = exp(-pow((uv.x - 0.58) * 3.2, 2.0));
          col += emeraldMist * spineGlow * 0.18;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const bgPlane = new THREE.Mesh(bgPlaneGeom, bgPlaneMat);
    bgPlane.position.set(0, 0, -14);
    scene.add(bgPlane);

    // Environment & Lighting
    scene.environment = buildEnvMap(renderer);
    scene.add(new THREE.AmbientLight(0x24826b, 1.15));

    const keyLight = new THREE.PointLight(0x34d399, 3.6, 26);
    keyLight.position.set(4, 4, 5.5);
    scene.add(keyLight);

    const goldLight = new THREE.PointLight(0xe5a93b, 3.2, 26);
    goldLight.position.set(-4.5, -2, 5.0);
    scene.add(goldLight);

    const rimLight = new THREE.PointLight(0x6ee7b7, 2.8, 26);
    rimLight.position.set(0, 5, -4);
    scene.add(rimLight);

    // Group holding the spiral spine, botanicals & helix cards (shifted right on desktop)
    const spiralOffsetX = isMobile ? 0 : 1.85;
    const spiralRoot = new THREE.Group();
    spiralRoot.position.x = spiralOffsetX;
    scene.add(spiralRoot);

    // 1. CENTRE: LUMINOUS CRYSTAL SPINE + INNER GLOW ROD (no heavy transmission pass -> 60fps!)
    const spineGroup = new THREE.Group();
    spiralRoot.add(spineGroup);

    const coreRodGeom = new THREE.CylinderGeometry(0.13, 0.13, 13.5, 20, 1, true);
    const coreRodMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float pulse = 0.5 + 0.5 * sin(vUv.y * 18.0 - uTime * 2.2);
          vec3 em = vec3(0.14, 0.51, 0.42);
          vec3 gd = vec3(0.90, 0.66, 0.23);
          vec3 col = mix(em, gd, pulse * 0.65);
          float rim = 1.0 - abs(vUv.x - 0.5) * 2.0;
          gl_FragColor = vec4(col, pow(rim, 1.3) * 0.90);
        }
      `,
    });
    const coreRod = new THREE.Mesh(coreRodGeom, coreRodMat);
    spineGroup.add(coreRod);

    const spineCount = 30;
    const vertGeom = createVertebraGeometry();
    const spineMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(0x99f6e4),
      emissive: new THREE.Color(0x0f4c3c),
      emissiveIntensity: 0.42,
      transparent: true,
      opacity: 0.88,
      roughness: 0.10,
      metalness: 0.14,
      iridescence: 1.0,
      iridescenceIOR: 1.4,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 2.3,
    });

    const spineInst = new THREE.InstancedMesh(vertGeom, spineMat, spineCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < spineCount; i++) {
      const y = (i - spineCount / 2) * 0.42;
      dummy.position.set(0, y, 0);
      dummy.rotation.set(0, i * 0.18, 0);
      const s = 0.56 + Math.sin(i * 0.4) * 0.05;
      dummy.scale.set(s, 0.78, s);
      dummy.updateMatrix();
      spineInst.setMatrixAt(i, dummy.matrix);
    }
    spineInst.instanceMatrix.needsUpdate = true;
    spineGroup.add(spineInst);

    // Outer Glass Tube enclosing the rotating spiral rod & botanicals
    const outerGlassGeom = new THREE.CylinderGeometry(0.94, 0.94, 14.0, 40, 1, true);
    const outerGlassMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      uniforms: {
        uTime: { value: 0 },
      },
      vertexShader: `
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec2 vUv;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        varying vec2 vUv;
        void main() {
          float ndotv = clamp(abs(dot(normalize(vNormal), normalize(vViewDir))), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.6);

          // Vertical studio glass sheen streaks
          float streak1 = exp(-pow((vUv.x - 0.18) * 18.0, 2.0)) * 0.32;
          float streak2 = exp(-pow((vUv.x - 0.82) * 22.0, 2.0)) * 0.20;
          float shimmer = 0.85 + 0.15 * sin(vUv.y * 8.0 - uTime * 0.9);

          vec3 rimCol = mix(vec3(0.45, 0.92, 0.78), vec3(0.95, 0.78, 0.42), vUv.y * 0.35);
          vec3 col = mix(vec3(0.12, 0.36, 0.30), rimCol, clamp(fresnel + streak1 + streak2, 0.0, 1.0));
          float alpha = clamp(0.06 + fresnel * 0.58 + (streak1 + streak2) * shimmer, 0.0, 0.72);

          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    const outerGlassRod = new THREE.Mesh(outerGlassGeom, outerGlassMat);
    outerGlassRod.renderOrder = 2;
    spiralRoot.add(outerGlassRod);

    // 2. BOTANICAL & COIN CORAL CLUSTERS AROUND SPINE (GPU Points)
    const flowerCount = isMobile ? 450 : 950;
    const fPos = new Float32Array(flowerCount * 3);
    const fCol = new Float32Array(flowerCount * 3);
    const fSize = new Float32Array(flowerCount);
    const fPhase = new Float32Array(flowerCount);

    const palette = [
      new THREE.Color('#24826B'),
      new THREE.Color('#166552'),
      new THREE.Color('#E5A93B'),
      new THREE.Color('#34D399'),
      new THREE.Color('#FDE68A'),
    ];

    for (let i = 0; i < flowerCount; i++) {
      const y = (Math.random() - 0.5) * 13.0;
      const angle = Math.random() * Math.PI * 2;
      const clusterR = 0.22 + Math.pow(Math.random(), 1.5) * 0.68;
      fPos[i * 3 + 0] = Math.cos(angle) * clusterR;
      fPos[i * 3 + 1] = y;
      fPos[i * 3 + 2] = Math.sin(angle) * clusterR;

      const c = palette[Math.floor(Math.random() * palette.length)];
      fCol[i * 3 + 0] = c.r;
      fCol[i * 3 + 1] = c.g;
      fCol[i * 3 + 2] = c.b;

      fSize[i] = 12 + Math.random() * 24;
      fPhase[i] = Math.random() * Math.PI * 2;
    }

    const flowerGeom = new THREE.BufferGeometry();
    flowerGeom.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
    flowerGeom.setAttribute('aColor', new THREE.BufferAttribute(fCol, 3));
    flowerGeom.setAttribute('aSize', new THREE.BufferAttribute(fSize, 1));
    flowerGeom.setAttribute('aPhase', new THREE.BufferAttribute(fPhase, 1));

    const flowerMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.25) },
      },
      vertexShader: `
        attribute vec3 aColor;
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vColor = aColor;
          vec3 p = position;
          p.x += sin(uTime * 1.3 + aPhase + p.y * 1.1) * 0.08;
          p.z += cos(uTime * 1.1 + aPhase + p.y * 1.0) * 0.08;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uPixelRatio * (5.5 / max(1.0, -mv.z));
          vAlpha = 0.55 + 0.45 * sin(uTime * 2.2 + aPhase * 3.0);
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        void main() {
          vec2 uv = gl_PointCoord - 0.5;
          float d = length(uv);
          if (d > 0.5) discard;
          float glow = pow(1.0 - d * 2.0, 1.8);
          gl_FragColor = vec4(vColor, glow * vAlpha * 0.85);
        }
      `,
    });

    const flowers = new THREE.Points(flowerGeom, flowerMat);
    spiralRoot.add(flowers);

    // 3. SOFT OUT-OF-FOCUS BOKEH & DUST PARTICLES
    const dustCount = isMobile ? 180 : 420;
    const dPos = new Float32Array(dustCount * 3);
    const dSize = new Float32Array(dustCount);
    const dPhase = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dPos[i * 3 + 0] = (Math.random() - 0.5) * 20;
      dPos[i * 3 + 1] = (Math.random() - 0.5) * 14;
      dPos[i * 3 + 2] = (Math.random() - 0.5) * 12 - 1.5;
      dSize[i] = 8 + Math.random() * 26;
      dPhase[i] = Math.random() * Math.PI * 2;
    }
    const dustGeom = new THREE.BufferGeometry();
    dustGeom.setAttribute('position', new THREE.BufferAttribute(dPos, 3));
    dustGeom.setAttribute('aSize', new THREE.BufferAttribute(dSize, 1));
    dustGeom.setAttribute('aPhase', new THREE.BufferAttribute(dPhase, 1));
    const dustMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 1.25) },
      },
      vertexShader: `
        attribute float aSize;
        attribute float aPhase;
        uniform float uTime;
        uniform float uPixelRatio;
        varying float vAlpha;
        void main() {
          vec3 p = position;
          p.y += sin(uTime * 0.4 + aPhase) * 0.25;
          p.x += cos(uTime * 0.3 + aPhase) * 0.18;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uPixelRatio * (5.0 / max(1.0, -mv.z));
          vAlpha = 0.20 + 0.22 * sin(uTime * 0.9 + aPhase);
        }
      `,
      fragmentShader: `
        varying float vAlpha;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          float bokeh = smoothstep(0.5, 0.05, d);
          gl_FragColor = vec4(0.95, 0.85, 0.58, bokeh * vAlpha);
        }
      `,
    });
    const dust = new THREE.Points(dustGeom, dustMat);
    scene.add(dust);

    // 5. 5 HELIX FROSTED-GLASS CARDS (Razor-sharp text + liquid smoke + hover glow)
    const cardGroup = new THREE.Group();
    spiralRoot.add(cardGroup);

    const cardGeom = createRoundedRectGeometry(3.15, 1.90, 0.20);
    const cardMeshes = [];

    CARDS_DATA.forEach((data, i) => {
      const tex = makeCardTexture(data);
      const tintCol = new THREE.Color(data.tint);
      const accentCol = new THREE.Color(data.accent);

      const mat = new THREE.ShaderMaterial({
        transparent: true,
        side: THREE.DoubleSide,
        uniforms: {
          uTex: { value: tex },
          uTint: { value: tintCol },
          uAccent: { value: accentCol },
          uTime: { value: 0 },
          uHover: { value: 0 },
          uActive: { value: 0 },
        },
        vertexShader: `
          varying vec2 vUv;
          void main() {
            vUv = uv;
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform sampler2D uTex;
          uniform vec3 uTint;
          uniform vec3 uAccent;
          uniform float uTime;
          uniform float uHover;
          uniform float uActive;
          varying vec2 vUv;

          float hash(vec2 p) {
            return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
          }
          float noise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            float a = hash(i);
            float b = hash(i + vec2(1.0, 0.0));
            float c = hash(i + vec2(0.0, 1.0));
            float d = hash(i + vec2(1.0, 1.0));
            return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
          }

          void main() {
            vec2 uv = vUv;
            vec4 tex = texture2D(uTex, uv);

            // Animated liquid smoke inside active / hovered card
            float n1 = noise(uv * 3.0 + vec2(uTime * 0.3, -uTime * 0.22));
            float n2 = noise(uv * 5.2 - vec2(uTime * 0.24, uTime * 0.28));
            float smoke = smoothstep(0.28, 0.85, n1 * 0.6 + n2 * 0.4);

            vec3 glassBg = mix(vec3(0.05, 0.09, 0.08), uTint, 0.68);
            glassBg += uAccent * smoke * (0.12 + 0.18 * uActive + 0.22 * uHover);

            // Thin bright iridescent edge
            float edgeX = min(uv.x, 1.0 - uv.x);
            float edgeY = min(uv.y, 1.0 - uv.y);
            float borderDist = min(edgeX, edgeY);
            float border = 1.0 - smoothstep(0.0, 0.020, borderDist);
            glassBg = mix(glassBg, uAccent, border * (0.45 + 0.55 * uHover + 0.25 * uActive));

            float baseAlpha = mix(0.58, 0.84, max(uActive, uHover));
            vec3 finalCol = mix(glassBg, tex.rgb, tex.a);
            float finalAlpha = max(baseAlpha, tex.a);

            gl_FragColor = vec4(finalCol, finalAlpha);
          }
        `,
      });

      const mesh = new THREE.Mesh(cardGeom, mat);
      mesh.userData = { index: i, href: data.href, hoverVal: 0 };
      cardGroup.add(mesh);
      cardMeshes.push(mesh);
    });

    // 6. SCROLL, MOUSE PARALLAX & RAYCASTER INTERACTION
    let targetP = 0;
    let currentP = 0;
    let targetFade = 0;
    let currentFade = 0;
    let mouseNX = 0;
    let mouseNY = 0;
    let hoveredCard = null;
    let isVisible = false;

    const raycaster = new THREE.Raycaster();
    const pointerVec = new THREE.Vector2();

    function updateScrollTargets() {
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight;
      const scrollable = Math.max(1, section.offsetHeight - vh);
      targetP = clamp01(-rect.top / scrollable);
      targetFade = clamp01((vh - rect.top) / (vh * 0.55));
      isVisible = rect.top < vh && rect.bottom > 0;
    }

    window.addEventListener('scroll', updateScrollTargets, { passive: true });
    window.addEventListener(
      'mousemove',
      (e) => {
        mouseNX = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        mouseNY = -(e.clientY / Math.max(1, window.innerHeight)) * 2 + 1;

        if (!isVisible || currentFade < 0.35) return;
        pointerVec.set(mouseNX, mouseNY);
        raycaster.setFromCamera(pointerVec, camera);
        const hits = raycaster.intersectObjects(cardMeshes);
        const frontHit = hits.find((h) => h.object.position.z > -0.2);
        hoveredCard = frontHit ? frontHit.object : null;
        canvas.style.cursor = hoveredCard ? 'pointer' : 'default';
      },
      { passive: true }
    );

    canvas.addEventListener('click', () => {
      if (hoveredCard && hoveredCard.userData.href) {
        window.location.href = hoveredCard.userData.href;
      }
    });

    window.addEventListener('resize', () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const mobile = w < 768;
      spiralRoot.position.x = mobile ? 0 : 1.85;
      camera.aspect = w / h;
      camera.position.z = mobile ? 11.5 : 9.4;
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.25));
      renderer.setSize(w, h);
    });

    updateScrollTargets();

    const startTime = performance.now();
    let spiralRaf = 0;
    function wakeSpiral() {
      if (!spiralRaf && !document.hidden) {
        spiralRaf = requestAnimationFrame(animate);
      }
    }
    window.addEventListener('scroll', wakeSpiral, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && (isVisible || currentFade >= 0.01 || targetFade >= 0.01)) {
        wakeSpiral();
      }
    });

    function animate(now) {
      if (document.hidden || (!isVisible && currentFade < 0.01 && targetFade < 0.01)) {
        spiralRaf = 0;
        return;
      }

      const t = (now - startTime) * 0.001;
      currentP = lerp(currentP, targetP, 0.09);
      currentFade = lerp(currentFade, targetFade, 0.14);

      sticky.style.opacity = currentFade.toFixed(3);
      if (currentFade < 0.01) {
        spiralRaf = 0;
        return;
      }

      // Subtle camera parallax
      camera.position.x = lerp(camera.position.x, mouseNX * 0.5, 0.06);
      camera.position.y = lerp(camera.position.y, mouseNY * 0.32, 0.06);
      camera.lookAt(0, 0, 0);

      // Luminous Spine + Outer Glass Rod + Botanicals + Aurora Backdrop
      bgPlaneMat.uniforms.uTime.value = t;
      bgPlaneMat.uniforms.uScroll.value = currentP;
      spineGroup.rotation.y = currentP * Math.PI * 1.4 + t * 0.10;
      coreRodMat.uniforms.uTime.value = t;
      outerGlassMat.uniforms.uTime.value = t;
      flowers.rotation.y = spineGroup.rotation.y * 0.9;
      flowerMat.uniforms.uTime.value = t;
      dustMat.uniforms.uTime.value = t;
      dust.rotation.y = t * 0.02;

      // Helix orbit for the 5 cards
      const activeIndex = currentP * (cardMeshes.length - 1);
      const radiusX = isMobile ? 1.8 : 2.35;
      const radiusZ = isMobile ? 2.0 : 2.55;
      const vSpread = 1.95;

      cardMeshes.forEach((mesh, i) => {
        const delta = i - activeIndex;
        const theta = delta * 1.32 + Math.sin(t * 0.45) * 0.025;

        const x = Math.sin(theta) * radiusX;
        const z = Math.cos(theta) * radiusZ;
        const y = -delta * vSpread;
        const rotY = -Math.sin(theta) * 0.44;

        const isHovered = hoveredCard === mesh ? 1 : 0;
        mesh.userData.hoverVal = lerp(mesh.userData.hoverVal, isHovered, 0.14);

        const cosNorm = (Math.cos(theta) + 1) * 0.5;
        const activeVal = clamp01(1 - Math.abs(delta) * 1.15);

        const scale = (0.74 + 0.26 * cosNorm) * (1 + mesh.userData.hoverVal * 0.055);
        mesh.position.set(x, y + mesh.userData.hoverVal * 0.12, z + mesh.userData.hoverVal * 0.28);
        mesh.rotation.set(mesh.userData.hoverVal * -0.04, rotY, 0);
        mesh.scale.setScalar(scale);

        mesh.material.uniforms.uTime.value = t;
        mesh.material.uniforms.uHover.value = mesh.userData.hoverVal;
        mesh.material.uniforms.uActive.value = activeVal;
      });

      renderer.render(scene, camera);
      spiralRaf = requestAnimationFrame(animate);
    }

    wakeSpiral();
  }

  window.KoshifySpiral3D = { init: initSpiral3D };
})();
