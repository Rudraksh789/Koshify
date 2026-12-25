(() => {
  'use strict';

  // 25 x 17 Maze with an isolated "4 0 4" centerpiece (cols 6..18, rows 6..10)
  // Entry to the center 404 chamber is at (row 12, col 9) and exit is at (row 4, col 19).
  const MAZE_MAP = [
    '#########################',
    '#S..#...#.......#.......#',
    '###.#.#.#.#####.#.#####.#',
    '#...#.#.......#...#.....#',
    '#.###.#############.###.#',
    '#.#.#.................#.#',
    '#.#.#.#.#..###..#.#.#.#.#',
    '#...#.#.#..#.#..#.#.#...#',
    '###.#.###..#.#..###.#.###',
    '#...#...#..#.#....#.#...#',
    '#.###.#.#..###....#.#.###',
    '#...#.#.................#',
    '###.#.###.###########.#.#',
    '#.....#...#.......#.....#',
    '#.#.###.#.#.#####.#.###.#',
    '#.#.....#.......#.....#G#',
    '#########################',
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
  let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    cw = r.width;
    ch = r.height;
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);
    cellW = cw / COLS;
    cellH = ch / ROWS;
  }
  resize();
  window.addEventListener('resize', resize);

  const ball = { x: 1.5, y: 1.5, vx: 0, vy: 0, radius: 0.30 };
  let startPos = { x: 1.5, y: 1.5 };
  let goal = { x: 22.5, y: 13.5 };
  let won = false;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (MAZE_MAP[r][c] === 'S') {
        startPos = { x: c + 0.5, y: r + 0.5 };
        ball.x = startPos.x;
        ball.y = startPos.y;
      } else if (MAZE_MAP[r][c] === 'G') {
        goal = { x: c + 0.5, y: r + 0.5 };
      }
    }
  }

  let targetTiltX = 0;
  let targetTiltY = 0;
  let curTiltX = 0;
  let curTiltY = 0;

  function wakeMaze() {
    if (!mazeRaf && !document.hidden) mazeRaf = requestAnimationFrame(loop);
  }

  function resetGame() {
    won = false;
    ball.x = startPos.x;
    ball.y = startPos.y;
    ball.vx = 0;
    ball.vy = 0;
    if (winOverlay) winOverlay.hidden = true;
    wakeMaze();
  }
  btnReplay?.addEventListener('click', resetGame);

  function handlePointer(clientX, clientY) {
    if (won) return;
    const nx = (clientX / Math.max(1, window.innerWidth)) * 2 - 1;
    const ny = (clientY / Math.max(1, window.innerHeight)) * 2 - 1;
    targetTiltY = clamp(nx * 18, -18, 18);
    // Moving cursor up (ny < 0) gives negative tiltX so ball rolls UP; cursor down rolls DOWN
    targetTiltX = clamp(ny * 18, -18, 18);
    wakeMaze();
  }

  window.addEventListener('mousemove', (e) => handlePointer(e.clientX, e.clientY), { passive: true });
  window.addEventListener(
    'touchmove',
    (e) => {
      if (e.touches && e.touches[0]) {
        handlePointer(e.touches[0].clientX, e.touches[0].clientY);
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
            ball.vx -= 1.25 * vn * nx;
            ball.vy -= 1.25 * vn * ny;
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

    // Goal Tile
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

    // 3D Extruded Walls
    const extrudeX = clamp(-curTiltY * 0.22, -4.5, 4.5);
    const extrudeY = clamp(curTiltX * 0.22 + 3.5, 1.5, 7.5);

    const isCenter404 = (r, c) => r >= 6 && r <= 10 && c >= 6 && c <= 18;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (MAZE_MAP[r][c] !== '#') continue;
        const isOuter = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
        ctx.fillStyle = isOuter || isCenter404(r, c) ? '#0F172A' : '#0F493B';
        ctx.fillRect(c * cellW + extrudeX, r * cellH + extrudeY, cellW + 0.5, cellH + 0.5);
      }
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (MAZE_MAP[r][c] !== '#') continue;
        const isOuter = r === 0 || r === ROWS - 1 || c === 0 || c === COLS - 1;
        const is404 = !isOuter && isCenter404(r, c);
        ctx.fillStyle = isOuter || is404 ? '#1A2536' : '#166552';
        ctx.fillRect(c * cellW, r * cellH, cellW + 0.6, cellH + 0.6);

        ctx.fillStyle = is404
          ? 'rgba(229, 169, 59, 0.55)'
          : isOuter
            ? 'rgba(255,255,255,0.08)'
            : 'rgba(110, 231, 183, 0.22)';
        ctx.fillRect(c * cellW, r * cellH, cellW, Math.max(2, cellH * 0.14));
      }
    }

    // Rolling Coin Gold Ball
    const bx = ball.x * cellW;
    const by = ball.y * cellH;
    const br = ball.radius * Math.min(cellW, cellH);

    ctx.fillStyle = 'rgba(26, 37, 54, 0.24)';
    ctx.beginPath();
    ctx.arc(bx + extrudeX * 0.6, by + extrudeY * 0.6, br * 0.95, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(bx - br * 0.3, by - br * 0.3, br * 0.1, bx, by, br);
    grad.addColorStop(0, '#FDE68A');
    grad.addColorStop(0.55, '#E5A93B');
    grad.addColorStop(1, '#B47814');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#166552';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  const startTime = performance.now();
  let mazeRaf = 0;
  function loop(now) {
    if (document.hidden) {
      mazeRaf = 0;
      return;
    }
    const t = (now - startTime) * 0.001;

    if (won) {
      targetTiltX = 0;
      targetTiltY = 0;
    }

    curTiltX = lerp(curTiltX, targetTiltX, 0.10);
    curTiltY = lerp(curTiltY, targetTiltY, 0.10);

    board.style.transform = `rotateX(${(-curTiltX * 0.7).toFixed(2)}deg) rotateY(${curTiltY.toFixed(2)}deg)`;

    if (!won) {
      const gx = (curTiltY / 18) * 0.014;
      const gy = (curTiltX / 18) * 0.014;
      ball.vx = clamp((ball.vx + gx) * 0.94, -0.20, 0.20);
      ball.vy = clamp((ball.vy + gy) * 0.94, -0.20, 0.20);

      ball.x += ball.vx;
      ball.y += ball.vy;
      resolveCollisions();

      if (Math.hypot(ball.x - goal.x, ball.y - goal.y) < 0.55) {
        won = true;
        if (winOverlay) winOverlay.hidden = false;
      }
    }

    drawMaze(t);
    if (won && Math.abs(curTiltX) < 0.05 && Math.abs(curTiltY) < 0.05) {
      mazeRaf = 0;
      return;
    }
    mazeRaf = requestAnimationFrame(loop);
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && !mazeRaf) mazeRaf = requestAnimationFrame(loop);
  });
  mazeRaf = requestAnimationFrame(loop);
})();
