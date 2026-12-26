(() => {
  'use strict';

  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  function renderDomSceneToCanvas(canvas, vw, vh, dpr) {
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, vw, vh);

    // 5. Treasure Chest SVG (drawn at exact DOM rect, matching viewBox="0 -26 140 150")
    const chestEl = document.querySelector('.chest-wrap');
    if (chestEl) {
      const r = chestEl.getBoundingClientRect();
      const scale = r.width / 140;
      const originX = r.left;
      const originY = r.top + 26 * scale;
      ctx.save();
      ctx.translate(originX, originY);
      ctx.scale(scale, scale);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Leaf
      ctx.fillStyle = '#166552';
      ctx.beginPath();
      ctx.moveTo(68, 42);
      ctx.bezierCurveTo(66, 12, 88, -14, 102, -20);
      ctx.bezierCurveTo(80, -12, 64, 6, 58, 22);
      ctx.bezierCurveTo(54, 32, 62, 40, 66, 42);
      ctx.closePath();
      ctx.fill();

      const leafGrad = ctx.createLinearGradient(66, 44, 104, -20);
      leafGrad.addColorStop(0, '#166552');
      leafGrad.addColorStop(1, '#24826B');
      ctx.fillStyle = leafGrad;
      ctx.beginPath();
      ctx.moveTo(70, 42);
      ctx.bezierCurveTo(70, 12, 102, -20, 102, -20);
      ctx.bezierCurveTo(110, 4, 96, 22, 82, 32);
      ctx.bezierCurveTo(76, 38, 72, 42, 70, 42);
      ctx.closePath();
      ctx.fill();

      // Chest body
      ctx.fillStyle = '#F8F7F4';
      ctx.strokeStyle = '#166552';
      ctx.lineWidth = 5.5;
      ctx.beginPath();
      ctx.moveTo(34, 34);
      ctx.lineTo(106, 34);
      ctx.quadraticCurveTo(122, 34, 122, 50);
      ctx.lineTo(122, 110);
      ctx.lineTo(18, 110);
      ctx.lineTo(18, 50);
      ctx.quadraticCurveTo(18, 34, 34, 34);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bands & ribs
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(18, 62); ctx.lineTo(122, 62);
      ctx.moveTo(18, 72); ctx.lineTo(54, 72);
      ctx.quadraticCurveTo(62, 84, 70, 84);
      ctx.quadraticCurveTo(78, 84, 86, 72);
      ctx.lineTo(122, 72);
      ctx.moveTo(46, 35); ctx.quadraticCurveTo(42, 48, 42, 62);
      ctx.moveTo(94, 35); ctx.quadraticCurveTo(98, 48, 98, 62);
      ctx.moveTo(42, 72); ctx.lineTo(42, 110);
      ctx.moveTo(98, 72); ctx.lineTo(98, 110);
      ctx.moveTo(34, 110); ctx.quadraticCurveTo(34, 94, 18, 94);
      ctx.moveTo(106, 110); ctx.quadraticCurveTo(106, 94, 122, 94);
      ctx.stroke();

      // Coin
      ctx.fillStyle = '#166552';
      ctx.beginPath(); ctx.arc(70, 65, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#E5A93B';
      ctx.beginPath(); ctx.arc(70, 65, 13.2, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(180,120,20,0.55)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(64.5, 68.5); ctx.lineTo(68.5, 64.5); ctx.lineTo(71.5, 67); ctx.lineTo(76, 61.5);
      ctx.stroke();
      ctx.restore();
    }

    // 6. Koshify Wordmark (drawn at exact DOM rect)
    const wmEl = document.querySelector('.wordmark');
    if (wmEl) {
      const r = wmEl.getBoundingClientRect();
      const style = window.getComputedStyle(wmEl);
      const fontSize = parseFloat(style.fontSize);
      ctx.save();
      ctx.font = `700 ${fontSize}px "Fredoka", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'center';
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height / 2 + fontSize * 0.03;

      const fullW = ctx.measureText('Koshify').width;
      const preW = ctx.measureText('Kosh').width;
      const iW = ctx.measureText('i').width;
      const startX = cx - fullW / 2;

      ctx.textAlign = 'left';
      ctx.fillStyle = '#1A2536';
      ctx.fillText('Kosh', startX, cy);
      ctx.fillText('fy', startX + preW + iW, cy);

      const metrics = ctx.measureText('i');
      const ascent = metrics.actualBoundingBoxAscent || fontSize * 0.72;
      ctx.save();
      ctx.beginPath();
      ctx.rect(startX + preW - 4, cy - ascent * 0.46, iW + 8, fontSize * 1.4);
      ctx.clip();
      ctx.fillText('i', startX + preW, cy);
      ctx.restore();

      ctx.fillStyle = '#E5A93B';
      ctx.beginPath();
      ctx.arc(startX + preW + iW * 0.5, cy - ascent * 0.78, fontSize * 0.095, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 8. Headline, Body & Metrics (drawn at exact DOM rects)
    function drawDomTextElement(el, highlightPhrase) {
      if (!el) return;
      const style = window.getComputedStyle(el);
      const r = el.getBoundingClientRect();
      const fontSize = parseFloat(style.fontSize);
      const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.4;
      ctx.save();
      ctx.font = `${style.fontWeight} ${fontSize}px ${style.fontFamily}`;
      if ('letterSpacing' in ctx && style.letterSpacing && style.letterSpacing !== 'normal') {
        ctx.letterSpacing = style.letterSpacing;
      }
      ctx.textBaseline = 'top';
      ctx.textAlign = 'center';

      const rawText = el.textContent.trim().replace(/\s+/g, ' ');
      const domSingleLine = highlightPhrase && r.height <= lineHeight * 1.35;
      const lines = [];
      if (domSingleLine) {
        lines.push(highlightPhrase ? rawText.replace('Lifelong Wisdom.', 'Lifelong\u00A0Wisdom.') : rawText);
      } else {
        const words = highlightPhrase
          ? rawText.replace('Lifelong Wisdom.', 'Lifelong\u00A0Wisdom.').split(' ')
          : rawText.split(' ');
        let cur = '';
        for (const w of words) {
          const test = cur ? `${cur} ${w}` : w;
          if (ctx.measureText(test).width > r.width + 6 && cur) {
            lines.push(cur);
            cur = w;
          } else {
            cur = test;
          }
        }
        if (cur) lines.push(cur);
      }

      lines.forEach((line, idx) => {
        const ly = r.top + idx * lineHeight + Math.max(0, (lineHeight - fontSize) * 0.25);
        const cx = r.left + r.width / 2;
        if (highlightPhrase && line.includes('Lifelong\u00A0Wisdom.')) {
          const tokens = line.split(' ');
          const lw = ctx.measureText(line).width;
          let wx = cx - lw / 2;
          ctx.textAlign = 'left';
          tokens.forEach((tok, ti) => {
            const isHi = tok === 'Lifelong\u00A0Wisdom.';
            ctx.fillStyle = isHi ? '#166552' : '#1A2536';
            const chunk = ti < tokens.length - 1 ? `${tok} ` : tok;
            const cw = ctx.measureText(chunk).width;
            ctx.fillText(chunk, wx, ly);
            if (isHi) {
              ctx.fillStyle = 'rgba(229, 169, 59, 0.50)';
              ctx.fillRect(wx, ly + fontSize * 1.0, ctx.measureText(tok).width, 4);
            }
            wx += cw;
          });
        } else {
          ctx.textAlign = 'center';
          ctx.fillStyle = style.color;
          ctx.fillText(line, cx, ly);
        }
      });
      ctx.restore();
    }

    drawDomTextElement(document.querySelector('.hero-headline'), true);
    drawDomTextElement(document.querySelector('.hero-body'), false);

    const stripEl = document.querySelector('.metrics-strip');
    if (stripEl) {
      const sr = stripEl.getBoundingClientRect();
      ctx.strokeStyle = 'rgba(26, 37, 54, 0.10)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(sr.left, sr.top);
      ctx.lineTo(sr.right, sr.top);
      ctx.stroke();

      stripEl.querySelectorAll('.metric-item').forEach((item) => {
        const valEl = item.querySelector('.metric-value');
        const lblEl = item.querySelector('.metric-label');
        [valEl, lblEl].forEach((tEl) => {
          if (!tEl) return;
          const tr = tEl.getBoundingClientRect();
          const st = window.getComputedStyle(tEl);
          ctx.font = `${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;
          ctx.fillStyle = st.color;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'top';
          ctx.fillText(tEl.textContent.trim(), tr.left + tr.width / 2, tr.top);
        });
      });
    }
  }

  function startLiquidDistortion() {
    const liquidCanvas = document.getElementById('liquid-canvas');
    if (!liquidCanvas) return;

    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    let vw = window.innerWidth;
    let vh = window.innerHeight;

    const texCanvas = document.createElement('canvas');

    function syncSize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = liquidCanvas.parentElement.getBoundingClientRect();
      vw = rect.width || window.innerWidth;
      vh = rect.height || window.innerHeight;
      liquidCanvas.width = Math.floor(vw * dpr);
      liquidCanvas.height = Math.floor(vh * dpr);
      texCanvas.width = liquidCanvas.width;
      texCanvas.height = liquidCanvas.height;
      renderDomSceneToCanvas(texCanvas, vw, vh, dpr);
    }

    syncSize();

    const gl = liquidCanvas.getContext('webgl', { alpha: true, antialias: false });
    if (!gl) {
      const ctx = liquidCanvas.getContext('2d');
      ctx.drawImage(texCanvas, 0, 0);
      window.addEventListener('resize', () => {
        syncSize();
        ctx.drawImage(texCanvas, 0, 0);
      });
      return;
    }

    const vertSrc = `
      attribute vec2 a_pos;
      varying vec2 v_uv;
      void main() {
        v_uv = a_pos * 0.5 + 0.5;
        v_uv.y = 1.0 - v_uv.y;
        gl_Position = vec4(a_pos, 0.0, 1.0);
      }
    `;

    const fragSrc = `
      precision mediump float;
      varying vec2 v_uv;
      uniform sampler2D u_tex;
      uniform vec2 u_resolution;
      uniform vec4 u_trail[5];
      uniform float u_time;

      void main() {
        vec2 uv = v_uv;
        vec2 aspect = vec2(u_resolution.x / max(1.0, u_resolution.y), 1.0);
        vec2 totalDisp = vec2(0.0);
        float energy = 0.0;

        for (int i = 0; i < 5; i++) {
          vec2 pos = u_trail[i].xy;
          vec2 vel = u_trail[i].zw;
          float speed = length(vel);
          if (speed > 0.0001) {
            vec2 diff = (uv - pos) * aspect;
            float dist = length(diff);
            float radius = 0.095 + float(i) * 0.011;
            float falloff = exp(-dist * dist / (radius * radius * 0.45));

            float wave = sin(dist * 26.0 - u_time * 5.5) * 0.22 + 0.78;
            vec2 drag = vel * falloff * wave * (1.0 - float(i) * 0.14);
            totalDisp -= drag;
            energy += length(drag);
          }
        }

        if (energy < 0.0003) {
          gl_FragColor = texture2D(u_tex, uv);
          return;
        }

        vec2 warpedUv = clamp(uv + totalDisp, vec2(0.001), vec2(0.999));
        vec2 chroma = totalDisp * 0.22;
        vec4 sR = texture2D(u_tex, clamp(warpedUv + chroma, 0.001, 0.999));
        vec4 sG = texture2D(u_tex, warpedUv);
        vec4 sB = texture2D(u_tex, clamp(warpedUv - chroma, 0.001, 0.999));

        float a = max(sG.a, max(sR.a, sB.a));
        vec3 col = vec3(sR.r, sG.g, sB.b);
        col += vec3(0.02, 0.045, 0.035) * clamp(energy * 12.0, 0.0, 1.0) * a;
        gl_FragColor = vec4(col, a);
      }
    `;

    function compile(type, src) {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      return s;
    }

    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, vertSrc));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, fragSrc));
    gl.linkProgram(prog);
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(prog, 'a_pos');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    function uploadTexture() {
      gl.viewport(0, 0, liquidCanvas.width, liquidCanvas.height);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, texCanvas);
    }
    uploadTexture();

    window.addEventListener('resize', () => {
      syncSize();
      uploadTexture();
    });

    const uTex = gl.getUniformLocation(prog, 'u_tex');
    const uRes = gl.getUniformLocation(prog, 'u_resolution');
    const uTime = gl.getUniformLocation(prog, 'u_time');
    const uTrail = gl.getUniformLocation(prog, 'u_trail');

    const trail = Array.from({ length: 5 }, () => ({ x: 0.5, y: 0.5, vx: 0, vy: 0 }));
    let pointer = { lastX: 0.5, lastY: 0.5, active: false };
    let rafRunning = false;
    let cachedRect = liquidCanvas.getBoundingClientRect();

    function updateCanvasRect() {
      cachedRect = liquidCanvas.getBoundingClientRect();
    }
    window.addEventListener('resize', updateCanvasRect, { passive: true });
    window.addEventListener('scroll', updateCanvasRect, { passive: true });

    function wakeLiquid() {
      if (!rafRunning && !document.hidden) {
        rafRunning = true;
        requestAnimationFrame(render);
      }
    }

    function onPointerMove(clientX, clientY) {
      if (cachedRect.bottom < 0 || cachedRect.top > window.innerHeight) return;
      const nx = clamp01((clientX - cachedRect.left) / Math.max(1, cachedRect.width));
      const ny = clamp01((clientY - cachedRect.top) / Math.max(1, cachedRect.height));
      if (!pointer.active) {
        pointer.lastX = nx;
        pointer.lastY = ny;
        pointer.active = true;
      }
      const dx = nx - pointer.lastX;
      const dy = ny - pointer.lastY;
      pointer.lastX = nx;
      pointer.lastY = ny;

      trail[0].x = nx;
      trail[0].y = ny;
      trail[0].vx = Math.max(-0.26, Math.min(0.26, trail[0].vx + dx * 3.6));
      trail[0].vy = Math.max(-0.26, Math.min(0.26, trail[0].vy + dy * 3.6));
      wakeLiquid();
    }

    window.addEventListener('mousemove', (e) => onPointerMove(e.clientX, e.clientY), { passive: true });
    window.addEventListener(
      'touchmove',
      (e) => {
        if (e.touches && e.touches[0]) {
          onPointerMove(e.touches[0].clientX, e.touches[0].clientY);
        }
      },
      { passive: true }
    );

    const heroContent = document.querySelector('.hero-content');
    if (heroContent) {
      heroContent.style.opacity = '0';
      heroContent.style.pointerEvents = 'none';
    }

    const start = performance.now();
    function render(now) {
      const t = (now - start) * 0.001;
      let energy = 0;

      for (let i = trail.length - 1; i > 0; i--) {
        trail[i].x = lerp(trail[i].x, trail[i - 1].x, 0.36);
        trail[i].y = lerp(trail[i].y, trail[i - 1].y, 0.36);
        trail[i].vx = lerp(trail[i].vx, trail[i - 1].vx, 0.34) * 0.93;
        trail[i].vy = lerp(trail[i].vy, trail[i - 1].vy, 0.34) * 0.93;
        energy += Math.abs(trail[i].vx) + Math.abs(trail[i].vy);
      }
      trail[0].vx *= 0.91;
      trail[0].vy *= 0.91;
      energy += Math.abs(trail[0].vx) + Math.abs(trail[0].vy);

      const flatTrail = new Float32Array(20);
      for (let i = 0; i < 5; i++) {
        flatTrail[i * 4 + 0] = trail[i].x;
        flatTrail[i * 4 + 1] = trail[i].y;
        flatTrail[i * 4 + 2] = trail[i].vx;
        flatTrail[i * 4 + 3] = trail[i].vy;
      }

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(uTex, 0);
      gl.uniform2f(uRes, liquidCanvas.width, liquidCanvas.height);
      gl.uniform1f(uTime, t);
      gl.uniform4fv(uTrail, flatTrail);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

      if (energy > 0.0002) {
        requestAnimationFrame(render);
      } else {
        rafRunning = false;
      }
    }
    wakeLiquid();
  }

  window.KoshifyLiquid = { start: startLiquidDistortion };
})();
