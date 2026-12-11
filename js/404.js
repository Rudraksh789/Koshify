(() => {
  'use strict';

  // 21 x 11 Maze where the inner walls spell "4 0 4"
  const MAZE_MAP = [
    '#####################',
    '#S.....#......#.....#',
    '#.#..#..####..#..#..#',
    '#.#..#..#..#..#..#..#',
    '#.####..#..#..####..#',
    '#....#..#..#.....#..#',
    '#....#..####.....#..#',
    '#.##.#........##.#..#',
    '#....#..####........#',
    '#...........#......G#',
    '#####################',
  ];

  const ROWS = MAZE_MAP.length;
  const COLS = MAZE_MAP[0].length;

  const board = document.getElementById('maze-board');
  const canvas = document.getElementById('maze-canvas');
  const ctx = canvas?.getContext('2d');
  const winOverlay = document.getElementById('maze-win-overlay');
  const btnReplay = document.getElementById('btn-replay');

  if (!board || !canvas || !ctx) return;

  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));

  let cw = 0;
  let ch = 0;
  let cellW = 0;
  let cellH = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = r.width;
    ch = r.height;
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);
    cellW = cw / COLS;
    cellH = ch / ROWS;
  }
  resize();
  window.addEventListener('resize', resize);

  // Ball state in grid coordinates
  const ball = { x: 1.5, y: 1.5, vx: 0, vy: 0, radius: 0.31 };
  let goal = { x: 19.5, y: 9.5 };
  let won = false;

  // Locate S and G
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (MAZE_MAP[r][c] === 'S') {
        ball.x = c + 0.5;
        ball.y = r + 0.5;
      } else if (MAZE_MAP[r][c] === 'G') {
        goal = { x: c + 0.5, y: r + 0.5 };
      }
    }
  }

  function resetGame() {
    won = false;
    ball.x = 1.5;
    ball.y = 1.5;
    ball.vx = 0;
    ball.vy = 0;
    if (winOverlay) winOverlay.hidden = true;
  }
  btnReplay?.addEventListener('click', resetGame);

  // Tilt state driven by mouse (or touch / arrow keys)
  let targetTiltX = 10; // gentle forward tilt by default
  let targetTiltY = 0;
  let curTiltX = 10;
  let curTiltY = 0;

  window.addEventListener(
    'mousemove',
    (e) => {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      targetTiltY = clamp(nx * 18, -18, 18);
      targetTiltX = clamp(-ny * 16 + 6, -16, 20);
    },
    { passive: true }
  );

  window.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches && e.touches[0]) {
        const nx = (e.touches[0].clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (e.touches[0].clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        targetTiltY = clamp(nx * 18, -18, 18);
        targetTiltX = clamp(-ny * 16 + 6, -16, 20);
      }
    },
    { passive: true }
  );

  function isWall(c, r) {
    if (r < 0 || r >= ROWS || c < 0 || c >= COLS) return true;
    return MAZE_MAP[r][c] === '#';
  }

  function resolveCollisions() {
    const rad = ball.radius;
    const minC = Math.floor(ball.x - rad - 1);
    const maxC = Math.floor(ball.x + rad + 1);
    const minR = Math.floor(ball.y - rad - 1);
    const maxR = Math.floor(ball.y + rad + 1);

    for (let r = minR; r <= maxR; r++) {
      for (let c = minC; c <= maxC; c++) {
        if (!isWall(c, r)) continue;
        const closestX = clamp(ball.x, c, c + 1);
        const closestY = clamp(ball.y, r, r + 1);
        const dx = ball.x - closestX;
        const dy = ball.y - closestY;
        const distSq = dx * dx + dy * dy;

        if (distSq < rad * rad && distSq > 1e-8) {
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          const overlap = rad - dist;
          ball.x += nx * overlap;
          ball.y += ny * overlap;

          const vn = ball.vx * nx + ball.vy * ny;
          if (vn < 0) {
            ball.vx -= 1.35 * vn * nx;
            ball.vy -= 1.35 * vn * ny;
          }
        }
      }
    }
  }

  function drawMaze(time) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#F8F7F4';
    ctx.fillRect(0, 0, cw, ch);

    // Subtle floor grid
    ctx.strokeStyle = 'rgba(26, 37, 54, 0.045)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = 1; c < COLS; c++) {
      ctx.moveTo(c * cellW, 0);
      ctx.lineTo(c * cellW, ch);
    }
    for (let r = 1; r < ROWS; r++) {
      ctx.moveTo(0, r * cellH);
      ctx.lineTo(cw, r * cellH);
    }
    ctx.stroke();

    // Goal Tile (Emerald Treasure Pad)
    const gx = goal.x * cellW;
    const gy = goal.y * cellH;
    const pulse = 0.78 + 0.22 * Math.sin(time * 4.0);
    ctx.fillStyle = `rgba(22, 101, 82, ${(0.22 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(gx, gy, Math.min(cellW, cellH) * 0.44, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#166552';
    ctx.beginPath();
    ctx.arc(gx, gy, Math.min(cellW, cellH) * 0.24, 0, Math.PI * 2);
    ctx.fill();

    // 3D Extruded Walls (depth offset responds slightly to tilt!)
    const extrudeX = clamp(-curTiltY * 0.25, -5, 5);
    const extrudeY = clamp(curTiltX * 0.28 + 3, 2, 8);

    // Draw extruded shadow/side faces first
    ctx.fillStyle = '#0F493B';
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (MAZE_MAP[r][c] !== '#') continue;
        ctx.fillRect(c * cellW + extrudeX, r * cellH + extrudeY, cellW + 0.5, cellH + 0.5);
      }
    }

    // Draw crisp top faces (highlight inner "404" blocks subtly in Sprout Teal/Emerald)
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (MAZE_MAP[r][c] !== '#') continue;
        const isOuter = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
        ctx.fillStyle = isOuter ? '#1A2536' : '#166552';
        ctx.fillRect(c * cellW, r * cellH, cellW + 0.6, cellH + 0.6);

        // Top highlight bevel
        ctx.fillStyle = isOuter ? 'rgba(255,255,255,0.08)' : 'rgba(110, 231, 183, 0.22)';
        ctx.fillRect(c * cellW, r * cellH, cellW, Math.max(2, cellH * 0.14));
      }
    }

    // Rolling Coin Gold Ball
    const bx = ball.x * cellW;
    const by = ball.y * cellH;
    const br = ball.radius * Math.min(cellW, cellH);

    // Ball drop shadow
    ctx.fillStyle = 'rgba(26, 37, 54, 0.24)';
    ctx.beginPath();
    ctx.arc(bx + extrudeX * 0.6, by + extrudeY * 0.6, br * 0.95, 0, Math.PI * 2);
    ctx.fill();

    // Coin Gold gradient sphere
    const grad = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.1, bx, by, br);
    grad.addColorStop(0, '#FDE68A');
    grad.addColorStop(0.55, '#E5A93B');
    grad.addColorStop(1, '#B47814');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#166552';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  const startTime = performance.now();
  function loop(now) {
    const t = (now - startTime) * 0.001;

    curTiltX = lerp(curTiltX, targetTiltX, 0.10);
    curTiltY = lerp(curTiltY, targetTiltY, 0.10);

    board.style.transform = `rotateX(${curTiltX.toFixed(2)}deg) rotateY(${curTiltY.toFixed(2)}deg)`;

    if (!won) {
      // Gravity proportional to board tilt
      const gx = (curTiltY / 18) * 0.013;
      const gy = ((curTiltX - 4) / 18) * 0.013;
      ball.vx = clamp((ball.vx + gx) * 0.94, -0.22, 0.22);
      ball.vy = clamp((ball.vy + gy) * 0.94, -0.22, 0.22);

      ball.x += ball.vx;
      ball.y += ball.vy;
      resolveCollisions();

      if (Math.hypot(ball.x - goal.x, ball.y - goal.y) < 0.55) {
        won = true;
        if (winOverlay) winOverlay.hidden = false;
      }
    }

    drawMaze(t);
    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();
