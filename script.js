"use strict";

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

const timeElement = document.getElementById("time");
const finalTimeElement = document.getElementById("finalTime");
const bestTimeElement = document.getElementById("bestTime");

const startScreen = document.getElementById("startScreen");
const gameOverScreen = document.getElementById("gameOverScreen");

const startButton = document.getElementById("startButton");
const restartButton = document.getElementById("restartButton");

const keys = {
  left: false,
  right: false
};

let canvasWidth = 0;
let canvasHeight = 0;
let pixelRatio = 1;

let gameRunning = false;
let startTime = 0;
let survivalTime = 0;
let previousTimestamp = 0;
let asteroidTimer = 0;
let shakeTime = 0;
let animationId = null;

let stars = [];
let asteroids = [];
let particles = [];

const ship = {
  x: 0,
  y: 0,
  width: 38,
  height: 52,
  speed: 350,
  tilt: 0
};

function resizeCanvas() {
  const rectangle = canvas.getBoundingClientRect();

  canvasWidth = rectangle.width;
  canvasHeight = rectangle.height;
  pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  canvas.width = Math.round(canvasWidth * pixelRatio);
  canvas.height = Math.round(canvasHeight * pixelRatio);

  ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

  if (!gameRunning) {
    ship.x = canvasWidth / 2;
    ship.y = canvasHeight - 80;
  } else {
    ship.x = Math.max(
      ship.width / 2,
      Math.min(canvasWidth - ship.width / 2, ship.x)
    );

    ship.y = canvasHeight - 80;
  }

  createStars();
  draw();
}

function createStars() {
  const wantedStars = Math.floor((canvasWidth * canvasHeight) / 4500);

  stars = [];

  for (let i = 0; i < wantedStars; i++) {
    stars.push({
      x: Math.random() * canvasWidth,
      y: Math.random() * canvasHeight,
      size: Math.random() * 1.8 + 0.4,
      speed: Math.random() * 35 + 12,
      alpha: Math.random() * 0.7 + 0.3,
      twinkleSpeed: Math.random() * 3 + 1,
      phase: Math.random() * Math.PI * 2
    });
  }
}

function resetGame() {
  asteroids = [];
  particles = [];

  survivalTime = 0;
  asteroidTimer = 0;
  shakeTime = 0;

  ship.x = canvasWidth / 2;
  ship.y = canvasHeight - 80;
  ship.tilt = 0;

  timeElement.textContent = "0.0";
}

function startGame() {
  if (animationId !== null) {
    cancelAnimationFrame(animationId);
  }

  resetGame();

  startScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");

  gameRunning = true;
  startTime = performance.now();
  previousTimestamp = startTime;

  animationId = requestAnimationFrame(gameLoop);
}

function endGame() {
  gameRunning = false;
  shakeTime = 0.35;

  createExplosion(ship.x, ship.y, 45);

  const savedRecord = Number(localStorage.getItem("asteroidBestTime")) || 0;
  const bestTime = Math.max(savedRecord, survivalTime);

  localStorage.setItem("asteroidBestTime", bestTime.toFixed(1));

  finalTimeElement.textContent = survivalTime.toFixed(1);
  bestTimeElement.textContent = bestTime.toFixed(1);

  setTimeout(() => {
    gameOverScreen.classList.remove("hidden");
  }, 500);
}

function gameLoop(timestamp) {
  const deltaTime = Math.min((timestamp - previousTimestamp) / 1000, 0.05);
  previousTimestamp = timestamp;

  if (gameRunning) {
    survivalTime = (timestamp - startTime) / 1000;
    timeElement.textContent = survivalTime.toFixed(1);

    update(deltaTime);
  } else {
    updateParticles(deltaTime);
    updateStars(deltaTime);
  }

  draw();

  if (gameRunning || particles.length > 0 || shakeTime > 0) {
    animationId = requestAnimationFrame(gameLoop);
  } else {
    animationId = null;
  }
}

function update(deltaTime) {
  updateStars(deltaTime);
  updateShip(deltaTime);
  updateAsteroids(deltaTime);
  updateParticles(deltaTime);

  asteroidTimer -= deltaTime;

  if (asteroidTimer <= 0) {
    spawnAsteroid();

    const minimumDelay = 0.18;
    const difficultyDelay = Math.max(
      minimumDelay,
      0.72 - survivalTime * 0.008
    );

    asteroidTimer = difficultyDelay * (0.65 + Math.random() * 0.7);
  }

  if (shakeTime > 0) {
    shakeTime -= deltaTime;
  }
}

function updateStars(deltaTime) {
  for (const star of stars) {
    star.y += star.speed * deltaTime;

    if (star.y > canvasHeight + 5) {
      star.y = -5;
      star.x = Math.random() * canvasWidth;
    }
  }
}

function updateShip(deltaTime) {
  let direction = 0;

  if (keys.left) {
    direction -= 1;
  }

  if (keys.right) {
    direction += 1;
  }

  ship.x += direction * ship.speed * deltaTime;

  const targetTilt = direction * 0.25;
  ship.tilt += (targetTilt - ship.tilt) * Math.min(1, deltaTime * 10);

  const halfWidth = ship.width / 2;

  if (ship.x < halfWidth) {
    ship.x = halfWidth;
  }

  if (ship.x > canvasWidth - halfWidth) {
    ship.x = canvasWidth - halfWidth;
  }

  if (Math.random() < 0.8) {
    createEngineParticle();
  }
}

function spawnAsteroid() {
  const radius = Math.random() * 22 + 15;
  const speedIncrease = Math.min(survivalTime * 4, 240);

  asteroids.push({
    x: radius + Math.random() * (canvasWidth - radius * 2),
    y: -radius - 10,
    radius: radius,
    speed: Math.random() * 90 + 135 + speedIncrease,
    drift: Math.random() * 55 - 27.5,
    rotation: Math.random() * Math.PI * 2,
    rotationSpeed: Math.random() * 2 - 1,
    points: createAsteroidShape()
  });
}

function createAsteroidShape() {
  const points = [];
  const pointCount = Math.floor(Math.random() * 4) + 8;

  for (let i = 0; i < pointCount; i++) {
    points.push(0.75 + Math.random() * 0.3);
  }

  return points;
}

function updateAsteroids(deltaTime) {
  for (let i = asteroids.length - 1; i >= 0; i--) {
    const asteroid = asteroids[i];

    asteroid.y += asteroid.speed * deltaTime;
    asteroid.x += asteroid.drift * deltaTime;
    asteroid.rotation += asteroid.rotationSpeed * deltaTime;

    if (asteroid.x < -asteroid.radius) {
      asteroid.x = canvasWidth + asteroid.radius;
    } else if (asteroid.x > canvasWidth + asteroid.radius) {
      asteroid.x = -asteroid.radius;
    }

    if (checkCollision(asteroid)) {
      endGame();
      return;
    }

    if (asteroid.y - asteroid.radius > canvasHeight + 20) {
      asteroids.splice(i, 1);
    }
  }
}

function checkCollision(asteroid) {
  /*
   * Pro jednoduchou a spolehlivou kolizi používáme kolem lodi
   * menší kruh. Díky tomu se počítají jen skutečné zásahy
   * a hráč není potrestán za těsné proletění kolem asteroidu.
   */
  const shipCollisionRadius = 14;
  const shipCollisionX = ship.x;
  const shipCollisionY = ship.y + 3;

  const deltaX = asteroid.x - shipCollisionX;
  const deltaY = asteroid.y - shipCollisionY;
  const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);

  return distance < asteroid.radius * 0.82 + shipCollisionRadius;
}

function createEngineParticle() {
  const life = Math.random() * 0.25 + 0.18;

  particles.push({
    x: ship.x + (Math.random() - 0.5) * 10,
    y: ship.y - 18,
    velocityX: (Math.random() - 0.5) * 30,
    velocityY: -(Math.random() * 100 + 80),
    size: Math.random() * 3 + 2,
    life: life,
    maximumLife: life,
    color: Math.random() > 0.45 ? "#ff9d00" : "#fff36a"
  });
}

function createExplosion(x, y, amount) {
  for (let i = 0; i < amount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 260 + 60;
    const life = Math.random() * 0.8 + 0.4;

    particles.push({
      x: x,
      y: y,
      velocityX: Math.cos(angle) * speed,
      velocityY: Math.sin(angle) * speed,
      size: Math.random() * 6 + 2,
      life: life,
      maximumLife: life,
      color: ["#ffe34d", "#ff9500", "#ff3b1f", "#ffffff"][
        Math.floor(Math.random() * 4)
      ]
    });
  }
}

function updateParticles(deltaTime) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];

    particle.x += particle.velocityX * deltaTime;
    particle.y += particle.velocityY * deltaTime;

    particle.velocityX *= Math.pow(0.97, deltaTime * 60);
    particle.velocityY *= Math.pow(0.97, deltaTime * 60);

    particle.life -= deltaTime;

    if (particle.life <= 0) {
      particles.splice(i, 1);
    }
  }

  if (shakeTime > 0) {
    shakeTime = Math.max(0, shakeTime - deltaTime);
  }
}

function draw() {
  ctx.save();

  let shakeX = 0;
  let shakeY = 0;

  if (shakeTime > 0) {
    const strength = shakeTime * 18;
    shakeX = (Math.random() - 0.5) * strength;
    shakeY = (Math.random() - 0.5) * strength;
  }

  ctx.translate(shakeX, shakeY);

  drawBackground();
  drawStars();

  for (const asteroid of asteroids) {
    drawAsteroid(asteroid);
  }

  drawParticles();

  if (gameRunning) {
    drawShip();
  }

  ctx.restore();
}

function drawBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, canvasHeight);

  gradient.addColorStop(0, "#02040d");
  gradient.addColorStop(0.5, "#070b1c");
  gradient.addColorStop(1, "#10102a");

  ctx.fillStyle = gradient;
  ctx.fillRect(-20, -20, canvasWidth + 40, canvasHeight + 40);

  const glow = ctx.createRadialGradient(
    canvasWidth / 2,
    canvasHeight,
    10,
    canvasWidth / 2,
    canvasHeight,
    canvasWidth * 0.8
  );

  glow.addColorStop(0, "rgba(43, 38, 110, 0.24)");
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");

  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, canvasWidth, canvasHeight);
}

function drawStars() {
  const time = performance.now() / 1000;

  for (const star of stars) {
    const twinkle =
      0.75 +
      Math.sin(time * star.twinkleSpeed + star.phase) * 0.25;

    ctx.globalAlpha = star.alpha * twinkle;
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.size, 0, Math.PI * 2);
    ctx.fill();

    if (star.size > 1.5) {
      ctx.globalAlpha = star.alpha * 0.25;
      ctx.fillRect(star.x - 3, star.y, 6, 0.7);
      ctx.fillRect(star.x, star.y - 3, 0.7, 6);
    }
  }

  ctx.globalAlpha = 1;
}

function drawShip() {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  ctx.rotate(ship.tilt);

  // Záře kolem lodi
  ctx.shadowColor = "#ffe34d";
  ctx.shadowBlur = 18;

  // Žlutá trojúhelníková loď míří dolů
  ctx.fillStyle = "#ffe34d";
  ctx.strokeStyle = "#fff6a3";
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(0, ship.height / 2);
  ctx.lineTo(-ship.width / 2, -ship.height / 2);
  ctx.lineTo(0, -ship.height / 2 + 11);
  ctx.lineTo(ship.width / 2, -ship.height / 2);
  ctx.closePath();

  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 0;

  // Kabina
  ctx.fillStyle = "#121c3d";
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 1.5;

  ctx.beginPath();
  ctx.ellipse(0, 2, 6, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Boční detaily
  ctx.fillStyle = "#ffb700";
  ctx.fillRect(-14, -17, 6, 15);
  ctx.fillRect(8, -17, 6, 15);

  ctx.restore();
}

function drawAsteroid(asteroid) {
  ctx.save();
  ctx.translate(asteroid.x, asteroid.y);
  ctx.rotate(asteroid.rotation);

  const gradient = ctx.createRadialGradient(
    -asteroid.radius * 0.35,
    -asteroid.radius * 0.4,
    1,
    0,
    0,
    asteroid.radius
  );

  gradient.addColorStop(0, "#a9a9b0");
  gradient.addColorStop(0.45, "#686873");
  gradient.addColorStop(1, "#292933");

  ctx.fillStyle = gradient;
  ctx.strokeStyle = "#b4b4ba";
  ctx.lineWidth = 1.5;
  ctx.shadowColor = "rgba(255, 255, 255, 0.2)";
  ctx.shadowBlur = 7;

  ctx.beginPath();

  for (let i = 0; i < asteroid.points.length; i++) {
    const angle = (i / asteroid.points.length) * Math.PI * 2;
    const radius = asteroid.radius * asteroid.points[i];
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;

    if (i === 0) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }

  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 0;

  drawCrater(
    -asteroid.radius * 0.28,
    -asteroid.radius * 0.14,
    asteroid.radius * 0.2
  );

  drawCrater(
    asteroid.radius * 0.25,
    asteroid.radius * 0.22,
    asteroid.radius * 0.13
  );

  if (asteroid.radius > 26) {
    drawCrater(
      asteroid.radius * 0.17,
      -asteroid.radius * 0.38,
      asteroid.radius * 0.1
    );
  }

  ctx.restore();
}

function drawCrater(x, y, radius) {
  ctx.fillStyle = "rgba(28, 28, 36, 0.65)";
  ctx.strokeStyle = "rgba(190, 190, 200, 0.25)";
  ctx.lineWidth = 1;

  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * 0.75, 0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawParticles() {
  for (const particle of particles) {
    const alpha = Math.max(0, particle.life / particle.maximumLife);

    ctx.globalAlpha = alpha;
    ctx.fillStyle = particle.color;
    ctx.shadowColor = particle.color;
    ctx.shadowBlur = 8;

    ctx.beginPath();
    ctx.arc(
      particle.x,
      particle.y,
      particle.size * alpha,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}

function setKeyState(event, pressed) {
  if (event.key === "ArrowLeft") {
    keys.left = pressed;
    event.preventDefault();
  }

  if (event.key === "ArrowRight") {
    keys.right = pressed;
    event.preventDefault();
  }

  if (
    pressed &&
    !gameRunning &&
    (event.key === "Enter" || event.key === " ")
  ) {
    startGame();
    event.preventDefault();
  }
}

window.addEventListener("keydown", (event) => {
  setKeyState(event, true);
});

window.addEventListener("keyup", (event) => {
  setKeyState(event, false);
});

window.addEventListener("blur", () => {
  keys.left = false;
  keys.right = false;
});

window.addEventListener("resize", resizeCanvas);

startButton.addEventListener("click", startGame);
restartButton.addEventListener("click", startGame);

bestTimeElement.textContent =
  (Number(localStorage.getItem("asteroidBestTime")) || 0).toFixed(1);

resizeCanvas();