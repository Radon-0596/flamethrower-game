// ==== BASIC SETUP ====
const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const scoreEl = document.getElementById("score");
const statusEl = document.getElementById("status");
const retryBtn = document.getElementById("retryBtn");

const smallHitSound = document.getElementById("smallHitSound");
const bigHitSound = document.getElementById("bigHitSound");

// Mobile / on-screen buttons
const btnLeft = document.getElementById("btnLeft");
const btnRight = document.getElementById("btnRight");
const btnFire = document.getElementById("btnFire");

// Load enemy image (used for both small + big enemies)
const enemyImg = new Image();
enemyImg.src = "assets/enemy.png";
let enemyImgLoaded = false;
enemyImg.onload = () => (enemyImgLoaded = true);

// ========= GAME STATE =========
let lastTime = 0;
let score = 0;
let gameOver = false;
let gameStarted = false;

// ==== PLAYER ====
const player = {
  width: 80,
  height: 20,
  x: canvas.width / 2 - 40,
  y: canvas.height - 60,
  speed: 400,
};

// Controls (keyboard + buttons)
const keys = { left: false, right: false, fire: false };

// Flame
const flame = {
  width: 40,
  maxHeight: 260,
  active: false,
};

// ==== ENEMIES ====
let smallEnemies = [];
let bigEnemy = null;
let bigSpawned = false;
let timeSinceLastSmall = 0;
let nextBossScore = 5;

// ======= KEYBOARD INPUT =======
window.addEventListener("keydown", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = true;
  if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = true;

  if (e.code === "Space") {
    keys.fire = true;
    e.preventDefault();
    if (!gameStarted) {
      gameStarted = true;
      statusEl.textContent = "Defend with your flamethrower!";
    }
  }
});

window.addEventListener("keyup", (e) => {
  if (e.code === "ArrowLeft" || e.code === "KeyA") keys.left = false;
  if (e.code === "ArrowRight" || e.code === "KeyD") keys.right = false;
  if (e.code === "Space") keys.fire = false;
});

// ======= MOBILE BUTTON CONTROLS =======
function bindControlButton(btn, onDown, onUp) {
  if (!btn) return;

  // Mouse (desktop)
  btn.addEventListener("mousedown", (e) => {
    e.preventDefault();
    onDown();
  });
  btn.addEventListener("mouseup", (e) => {
    e.preventDefault();
    onUp();
  });
  btn.addEventListener("mouseleave", (e) => {
    e.preventDefault();
    onUp();
  });

  // Touch (mobile)
  btn.addEventListener(
    "touchstart",
    (e) => {
      e.preventDefault();
      onDown();
    },
    { passive: false }
  );
  btn.addEventListener(
    "touchend",
    (e) => {
      e.preventDefault();
      onUp();
    },
    { passive: false }
  );
  btn.addEventListener(
    "touchcancel",
    (e) => {
      e.preventDefault();
      onUp();
    },
    { passive: false }
  );
}

bindControlButton(
  btnLeft,
  () => {
    keys.left = true;
  },
  () => {
    keys.left = false;
  }
);

bindControlButton(
  btnRight,
  () => {
    keys.right = true;
  },
  () => {
    keys.right = false;
  }
);

bindControlButton(
  btnFire,
  () => {
    keys.fire = true;
    if (!gameStarted) {
      gameStarted = true;
      statusEl.textContent = "Defend with your flamethrower!";
    }
  },
  () => {
    keys.fire = false;
  }
);

// ==== SPAWNING ====
function spawnSmallEnemy() {
  const size = 60;
  const x = Math.random() * (canvas.width - size);
  const speed = 60 + Math.random() * 60;

  smallEnemies.push({
    x,
    y: -size,
    width: size,
    height: size,
    speed,
    type: "small",
  });
}

function spawnBigEnemy() {
  const size = 120;
  bigEnemy = {
    x: canvas.width / 2 - size / 2,
    y: -size,
    width: size,
    height: size,
    speed: 50,
    type: "big",
    hp: 5,
  };
}

// ==== GAME LOOP ====
function update(dt) {
  if (!gameStarted || gameOver) return;

  // Move player
  if (keys.left) player.x -= player.speed * dt;
  if (keys.right) player.x += player.speed * dt;

  // Clamp inside canvas
  player.x = Math.max(0, Math.min(canvas.width - player.width, player.x));

  // Flame
  flame.active = keys.fire;
  flame.x = player.x + player.width / 2 - flame.width / 2;
  flame.y = player.y - flame.maxHeight;

  // Spawn small enemies
  timeSinceLastSmall += dt;
  if (timeSinceLastSmall > 1.2) {
    spawnSmallEnemy();
    timeSinceLastSmall = 0;
  }

  // Spawn boss every +5 score
  if (!bigSpawned && score >= nextBossScore) {
    spawnBigEnemy();
    statusEl.textContent = "Boss incoming!";
    bigSpawned = true;
    nextBossScore += 5;
  }

  // Move small enemies
  for (let i = smallEnemies.length - 1; i >= 0; i--) {
    const e = smallEnemies[i];
    e.y += e.speed * dt;

    if (e.y + e.height >= canvas.height - 40) {
      triggerGameOver("Game Over! Tap Retry to play again.");
      return;
    }

    if (flame.active && rectsOverlap(getFlameRect(), e)) {
      playSound(smallHitSound);
      score++;
      updateScore();
      smallEnemies.splice(i, 1);
    }
  }

  // Move big enemy
  if (bigEnemy) {
    bigEnemy.y += bigEnemy.speed * dt;

    if (bigEnemy.y + bigEnemy.height >= canvas.height - 40) {
      triggerGameOver("The boss broke through! Try again.");
      return;
    }

    if (flame.active && rectsOverlap(getFlameRect(), bigEnemy)) {
      bigEnemy.hp--;
      playSound(bigHitSound);

      if (bigEnemy.hp <= 0) {
        score += 10;
        updateScore();
        statusEl.textContent = "Boss defeated!";
        bigEnemy = null;
        bigSpawned = false;
      }
    }
  }
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // ground
  ctx.fillStyle = "#020617";
  ctx.fillRect(0, canvas.height - 40, canvas.width, 40);

  // player
  ctx.fillStyle = "#f97316";
  ctx.fillRect(player.x, player.y, player.width, player.height);

  // nozzle
  ctx.fillStyle = "#facc15";
  ctx.fillRect(player.x + player.width / 2 - 6, player.y - 10, 12, 10);

  // flame
  if (flame.active) {
    const fr = getFlameRect();
    const g = ctx.createLinearGradient(fr.x, fr.y + fr.height, fr.x, fr.y);
    g.addColorStop(0, "rgba(249,115,22,0.1)");
    g.addColorStop(0.4, "rgba(249,115,22,0.6)");
    g.addColorStop(1, "rgba(234,179,8,0.9)");

    ctx.fillStyle = g;
    ctx.fillRect(fr.x, fr.y, fr.width, fr.height);
  }

  // small enemies
  smallEnemies.forEach((e) => {
    if (enemyImgLoaded) {
      ctx.drawImage(enemyImg, e.x, e.y, e.width, e.height);
    } else {
      ctx.fillStyle = "#38bdf8";
      ctx.fillRect(e.x, e.y, e.width, e.height);
    }
  });

  // big enemy
  if (bigEnemy) {
    if (enemyImgLoaded) {
      ctx.drawImage(
        enemyImg,
        bigEnemy.x,
        bigEnemy.y,
        bigEnemy.width,
        bigEnemy.height
      );
    } else {
      ctx.fillStyle = "#ef4444";
      ctx.fillRect(bigEnemy.x, bigEnemy.y, bigEnemy.width, bigEnemy.height);
    }

    ctx.fillStyle = "#0f172a";
    ctx.font = "16px system-ui";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      `HP: ${bigEnemy.hp}`,
      bigEnemy.x + bigEnemy.width / 2,
      bigEnemy.y + bigEnemy.height / 2
    );
  }
}

// ==== GAME OVER HANDLER ====
function triggerGameOver(message) {
  gameOver = true;
  statusEl.textContent = message;
  retryBtn.style.display = "block";
}

// Retry button logic
retryBtn.addEventListener("click", resetGame);

function resetGame() {
  score = 0;
  gameOver = false;
  gameStarted = false;

  smallEnemies = [];
  bigEnemy = null;
  bigSpawned = false;
  nextBossScore = 5;

  player.x = canvas.width / 2 - player.width / 2;

  updateScore();
  statusEl.textContent = "Press Space or use buttons to Start";

  retryBtn.style.display = "none";
}

// ==== HELPERS ====
function getFlameRect() {
  return {
    x: player.x + player.width / 2 - flame.width / 2,
    y: player.y - flame.maxHeight,
    width: flame.width,
    height: flame.maxHeight,
  };
}

function rectsOverlap(a, b) {
  return !(
    a.x + a.width < b.x ||
    a.x > b.x + b.width ||
    a.y + a.height < b.y ||
    a.y > b.y + b.height
  );
}

function updateScore() {
  scoreEl.textContent = score;
}

function playSound(audioEl) {
  if (!audioEl) return;
  audioEl.currentTime = 0;
  audioEl.play().catch(() => {});
}

// ==== MAIN LOOP ====
function loop(timestamp) {
  const dt = (timestamp - lastTime) / 1000;
  lastTime = timestamp;

  update(dt);
  draw();

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
