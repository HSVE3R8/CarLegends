const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");

// Game State Setup
let state = loadGameData();
let activeCarConfig = CONFIG.CARS.find(c => c.id === state.currentCarId) || CONFIG.CARS[0];

const carState = {
  x: CONFIG.MAP.width / 2,
  y: 180,
  vx: 0,
  vy: 0,
  angle: 0,
  currentDriftScore: 0,
  driftStreakTimer: 0
};

// Controls Map
const keys = {};
window.addEventListener("keydown", e => { keys[e.key.toLowerCase()] = true; });
window.addEventListener("keyup", e => { keys[e.key.toLowerCase()] = false; });

// Dynamic Viewport / Camera Object tracking the player position
const camera = { x: 0, y: 0 };

function initGarage() {
  const container = document.getElementById("dealership-grid");
  container.innerHTML = "";

  CONFIG.CARS.forEach(car => {
    const isOwned = state.ownedCars.includes(car.id);
    const isEquipped = state.currentCarId === car.id;
    
    const card = document.createElement("div");
    card.className = `car-card ${isEquipped ? 'active-car' : ''}`;
    
    card.innerHTML = `
      <h3 style="color: ${car.color}">${car.name}</h3>
      <div class="car-stats">
        <span>Power Accel: ${Math.round(car.accel * 100)}</span>
        <span>Drift Multiplier: ${car.multiplier}x</span>
      </div>
    `;

    const actionBtn = document.createElement("button");
    actionBtn.className = "garage-btn";

    if (isEquipped) {
      actionBtn.textContent = "Equipped";
      actionBtn.disabled = true;
    } else if (isOwned) {
      actionBtn.textContent = "Drive Car";
      actionBtn.onclick = () => {
        state.currentCarId = car.id;
        activeCarConfig = car;
        saveGameData(state);
        initGarage();
      };
    } else {
      actionBtn.textContent = `Buy ($${car.price})`;
      actionBtn.disabled = state.cash < car.price;
      actionBtn.onclick = () => {
        if (state.cash >= car.price) {
          state.cash -= car.price;
          state.ownedCars.push(car.id);
          state.currentCarId = car.id;
          activeCarConfig = car;
          saveGameData(state);
          initGarage();
        }
      };
    }

    card.appendChild(actionBtn);
    container.appendChild(card);
  });

  document.getElementById("car-name").textContent = activeCarConfig.name;
}

function updatePhysics() {
  const up = keys["w"] || keys["arrowup"];
  const down = keys["s"] || keys["arrowdown"];
  const left = keys["a"] || keys["arrowleft"];
  const right = keys["d"] || keys["arrowright"];
  const handbrake = keys[" "];

  const totalSpeed = Math.hypot(carState.vx, carState.vy);

  // Steer only when rolling forward or reverse
  if (totalSpeed > 0.4) {
    const directionFactor = down && !up ? -1 : 1;
    let turnRadius = activeCarConfig.turn;
    if (handbrake) turnRadius *= 1.4; // Loose setup on e-brake kick

    if (left) carState.angle -= turnRadius * directionFactor;
    if (right) carState.angle += turnRadius * directionFactor;
  }

  // Acceleration inputs
  if (up) {
    carState.vx += Math.cos(carState.angle) * activeCarConfig.accel;
    carState.vy += Math.sin(carState.angle) * activeCarConfig.accel;
  } else if (down) {
    carState.vx -= Math.cos(carState.angle) * activeCarConfig.accel * 0.6;
    carState.vy -= Math.sin(carState.angle) * activeCarConfig.accel * 0.6;
  }

  // Advanced Drift Vector separation (Forward vs Lateral slip)
  const forwardX = Math.cos(carState.angle);
  const forwardY = Math.sin(carState.angle);
  const sideX = -forwardY;
  const sideY = forwardX;

  let fSpeed = carState.vx * forwardX + carState.vy * forwardY;
  let sSpeed = carState.vx * sideX + carState.vy * sideY;

  // Reduce side grip based on handbrake state to slide out tail
  const tireGrip = handbrake ? 0.95 : activeCarConfig.grip;
  sSpeed *= tireGrip;
  fSpeed *= 0.985; // Wind aerodynamic resistance

  carState.vx = forwardX * fSpeed + sideX * sSpeed;
  carState.vy = forwardY * fSpeed + sideY * sSpeed;

  carState.x += carState.vx;
  carState.y += carState.vy;

  // Keep car within overall map borders
  carState.x = Math.max(50, Math.min(CONFIG.MAP.width - 50, carState.x));
  carState.y = Math.max(50, Math.min(CONFIG.MAP.height - 50, carState.y));

  // Core Scoring Engine Logic
  const sideSlipIntensity = Math.abs(sSpeed);
  const validDriftAngle = sideSlipIntensity > 1.3 && totalSpeed > 2.5;

  const driftWrapper = document.getElementById("drift-wrapper");
  if (validDriftAngle) {
    carState.currentDriftScore += sideSlipIntensity * 0.4;
    carState.driftStreakTimer = 40; // Maintain window frame grace before resetting
    driftWrapper.classList.add("active");
    document.getElementById("drift-score").textContent = Math.floor(carState.currentDriftScore);
    document.getElementById("drift-multiplier").textContent = `${activeCarConfig.multiplier}x`;
  } else if (carState.driftStreakTimer > 0) {
    carState.driftStreakTimer--;
  } else if (carState.currentDriftScore > 0) {
    // Bank points directly to cash wallet
    const payout = Math.floor(carState.currentDriftScore * activeCarConfig.multiplier);
    state.cash += payout;
    carState.currentDriftScore = 0;
    driftWrapper.classList.remove("active");
    saveGameData(state);
    initGarage(); 
  }

  document.getElementById("cash-value").textContent = Math.floor(state.cash);
}

function drawScene() {
  // Center camera position over player location
  camera.x = carState.x - canvas.width / 2;
  camera.y = carState.y - canvas.height / 2;

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  // 1. Draw Map Background Outfields
  ctx.fillStyle = CONFIG.MAP.outerColor;
  ctx.fillRect(0, 0, CONFIG.MAP.width, CONFIG.MAP.height);

  // 2. Draw Wide Open Track Circuit
  ctx.strokeStyle = CONFIG.MAP.innerColor;
  ctx.lineWidth = CONFIG.MAP.trackWidth;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  
  ctx.beginPath();
  ctx.moveTo(200, 200);
  ctx.lineTo(CONFIG.MAP.width - 200, 200);
  ctx.lineTo(CONFIG.MAP.width - 200, CONFIG.MAP.height - 200);
  ctx.lineTo(200, CONFIG.MAP.height - 200);
  ctx.closePath();
  ctx.stroke();

  // 3. Draw Player Car Model
  ctx.save();
  ctx.translate(carState.x, carState.y);
  ctx.rotate(carState.angle);

  ctx.fillStyle = activeCarConfig.color;
  ctx.fillRect(-22, -11, 44, 22); // Body frame

  ctx.fillStyle = "#090d16"; // Cockpit windshield
  ctx.fillRect(4, -8, 10, 16);
  ctx.restore();

  ctx.restore();
}

function gameLoop() {
  updatePhysics();
  drawScene();
  requestAnimationFrame(gameLoop);
}

// Initial Core Boot Setup
initGarage();
gameLoop();
