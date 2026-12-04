// --- GAME ENGINE AND VEHICLE STATES ---
var cars = [
  { id: "vf_ss", name: "Holden Commodore VF SS", price: 0, accel: 35, handling: 3.4, color: "#dc2626", size: {w:2.1, l:4.9, h:1.4} },
  { id: "maloo", name: "HSV Maloo R8 Ute", price: 2500, accel: 45, handling: 3.6, color: "#f97316", size: {w:2.1, l:5.1, h:1.3} },
  { id: "torana", name: "Holden Torana A9X LX", price: 7500, accel: 58, handling: 4.0, color: "#facc15", size: {w:1.9, l:4.5, h:1.3} }
];

var cash = 0;
var owned = new Set(["vf_ss"]);
var currentCar = cars[0];
var garageOpen = false;

var vehicle = { x: 0, z: 0, vx: 0, vz: 0, angle: 0, speed: 0 };
var pendingDrift = 0;
var driftTimer = 0;
var keys = {};

// --- INITIALIZE THREE.JS GRAPHICS ---
var scene = new THREE.Scene();
scene.background = new THREE.Color(0x1a1a24);
scene.fog = new THREE.FogExp2(0x1a1a24, 0.015);

var camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
var renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

// Environment Lighting Configuration
var ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
scene.add(ambientLight);
var dirLight = new THREE.DirectionalLight(0xffffff, 0.8);
dirLight.position.set(100, 150, 50);
scene.add(dirLight);

// Environment Ground Track Geometry
var floorGeo = new THREE.PlaneGeometry(2000, 2000);
var floorMat = new THREE.MeshStandardMaterial({ color: 0x222530, roughness: 0.8 });
var floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

var grid = new THREE.GridHelper(2000, 100, 0x475569, 0x334155);
grid.position.y = 0.01;
scene.add(grid);

// Spline Curved Race Track Generation
var trackPoints = [
  new THREE.Vector3(0, 0.02, 0),
  new THREE.Vector3(120, 0.02, 30),
  new THREE.Vector3(200, 0.02, 150),
  new THREE.Vector3(100, 0.02, 280),
  new THREE.Vector3(-120, 0.02, 200),
  new THREE.Vector3(-180, 0.02, 50)
];
var trackCurve = new THREE.CatmullRomCurve3(trackPoints, true);
var trackGeo = new THREE.TubeGeometry(trackCurve, 64, 18, 16, true);
var trackMat = new THREE.MeshStandardMaterial({ color: 0x111318, roughness: 0.6 });
var trackMesh = new THREE.Mesh(trackGeo, trackMat);
trackMesh.scale.set(1, 0.01, 1);
scene.add(trackMesh);

// --- CAR GENERATION ENGINE ---
var carGroup = new THREE.Group();
scene.add(carGroup);

function buildCarMesh(config) {
  while(carGroup.children.length > 0){ carGroup.remove(carGroup.children[0]); }

  // Car Base Chassis Block
  var bodyGeo = new THREE.BoxGeometry(config.size.w, config.size.h, config.size.l);
  var bodyMat = new THREE.MeshStandardMaterial({ color: config.color, roughness: 0.2, metalness: 0.5 });
  var bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.position.y = config.size.h / 2 + 0.2;
  carGroup.add(bodyMesh);

  // Cabin Windows Block Structure
  var cabinGeo = new THREE.BoxGeometry(config.size.w * 0.85, config.size.h * 0.6, config.size.l * 0.5);
  var cabinMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.1 });
  var cabinMesh = new THREE.Mesh(cabinGeo, cabinMat);
  cabinMesh.position.set(0, config.size.h + 0.1, -config.size.l * 0.05);
  carGroup.add(cabinMesh);

  // High Performance Downforce Rear Spoiler Wing
  var wingGeo = new THREE.BoxGeometry(config.size.w * 0.9, 0.1, 0.4);
  var wingMesh = new THREE.Mesh(wingGeo, bodyMat);
  wingMesh.position.set(0, config.size.h + 0.1, config.size.l / 2 - 0.2);
  carGroup.add(wingMesh);
}
buildCarMesh(currentCar);

// --- TIRE SMOKE PARTICLE LIFECYCLE ---
var particles = [];
var smokeGeo = new THREE.SphereGeometry(0.4, 4, 4);
var smokeMat = new THREE.MeshBasicMaterial({ color: 0xcccccc, transparent: true, opacity: 0.4 });

function createSmoke(x, z) {
  var p = new THREE.Mesh(smokeGeo, smokeMat.clone());
  p.position.set(x + (Math.random()-0.5), 0.2, z + (Math.random()-0.5));
  scene.add(p);
  particles.push({ mesh: p, life: 1.0 });
}

// --- HARDWARE INPUT EVENT HANDLING ---
window.addEventListener('keydown', function(e) {
  keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === 'g') toggleGarage();
});
window.addEventListener('keyup', function(e) { keys[e.key.toLowerCase()] = false; });

// --- HUD INTERACTION INTERFACES ---
function toggleGarage() {
  garageOpen = !garageOpen;
  document.getElementById("garageModal").style.display = garageOpen ? "flex" : "none";
  if (garageOpen) renderGarage();
}
document.getElementById("openGarageBtn").onclick = toggleGarage;
document.getElementById("closeGarageBtn").onclick = toggleGarage;

function renderGarage() {
  document.getElementById("garageCash").textContent = Math.floor(cash);
  var list = document.getElementById("carList");
  list.innerHTML = "";
  cars.forEach(function(c) {
    var isOwned = owned.has(c.id);
    var isEquipped = currentCar.id === c.id;
    var row = document.createElement("div");
    row.className = "carRow";
    
    var infoDiv = document.createElement("div");
    infoDiv.className = "carInfo";
    infoDiv.innerHTML = '<div><span class="badge" style="background:' + c.color + '"></span><strong>' + c.name + '</strong></div><div class="sub">Power: ' + c.accel + 'kW</div>';
    row.appendChild(infoDiv);

    var btnDiv = document.createElement("div");
    if (isEquipped) {
      btnDiv.innerHTML = '<span class="sub" style="color:#64748b">Active</span>';
    } else if (isOwned) {
      var btn = document.createElement("button");
      btn.style.background = "#2563eb";
      btn.textContent = "Drive";
      btn.onclick = function() { selectCar(c.id); };
      btnDiv.appendChild(btn);
    } else {
      var btn = document.createElement("button");
      if (cash < c.price) btn.disabled = true;
      btn.textContent = 'Buy $' + c.price;
      btn.onclick = function() { buyCar(c.id); };
      btnDiv.appendChild(btn);
    }
    row.appendChild(btnDiv);
    list.appendChild(row);
  });
}

function buyCar(id) {
  var target = cars.find(function(c) { return c.id === id; });
  if(cash >= target.price) { cash -= target.price; owned.add(id); currentCar = target; buildCarMesh(target); updateHUD(); renderGarage(); }
}
function selectCar(id) {
  currentCar = cars.find(function(c) { return c.id === id; }); buildCarMesh(currentCar); updateHUD(); renderGarage();
}
function updateHUD() {
  document.getElementById("cash").textContent = Math.floor(cash);
  document.getElementById("carName").textContent = currentCar.name;
}

window.buyCar = buyCar;
window.selectCar = selectCar;

// --- PHYSICS TICK ENGINE AND CAMERA RENDER ---
var clock = new THREE.Clock();

function tick() {
  requestAnimationFrame(tick);
  var dt = Math.min(0.03, clock.getDelta());

  if (!garageOpen) {
    var forward = (keys["w"] || keys["arrowup"] ? 1 : 0) - (keys["s"] || keys["arrowdown"] ? 1 : 0);
    var steer = (keys["d"] || keys["arrowright"] ? 1 : 0) - (keys["a"] || keys["arrowleft"] ? 1 : 0);
    
    if (vehicle.speed > 2) {
      var rDir = vehicle.speed > 0 ? 1 : -1;
      vehicle.angle -= steer * currentCar.handling * dt * rDir * Math.min(1, Math.abs(vehicle.speed)/30);
    }

    if (forward !== 0) {
      vehicle.speed += forward * currentCar.accel * dt;
    } else {
      vehicle.speed *= Math.pow(0.96, dt * 60);
    }
    vehicle.speed = Math.max(-30, Math.min(90, vehicle.speed));

    var fx = Math.sin(vehicle.angle), fz = Math.cos(vehicle.angle);
    vehicle.vx = fx * vehicle.speed;
    vehicle.vz = fz * vehicle.speed;

    vehicle.x += vehicle.vx * dt;
    vehicle.z += vehicle.vz * dt;

    carGroup.position.set(vehicle.x, 0, vehicle.z);
    carGroup.rotation.y = vehicle.angle + Math.PI;

    // Evaluate Drift Logic Conditions
    var isDrifting = Math.abs(steer) > 0.1 && Math.abs(vehicle.speed) > 35;
    if (isDrifting) {
      pendingDrift += Math.abs(vehicle.speed) * dt * 0.8;
      driftTimer = 0.5;
      document.getElementById("driftScore").textContent = Math.floor(pendingDrift) + " PTS";
      document.getElementById("driftStatus").textContent = "DRIFTING";
      createSmoke(vehicle.x, vehicle.z);
    } else if (pendingDrift > 0) {
      driftTimer -= dt;
      if (driftTimer <= 0) {
        cash += Math.round(pendingDrift);
        pendingDrift = 0;
        updateHUD();
        document.getElementById("driftStatus").textContent = "CASH BANKED!";
      }
    }

    // Camera Chase Positioning Tracking Configurations
    var camDist = 14; var camHeight = 5;
    var targetCamX = vehicle.x - fx * camDist;
    var targetCamZ = vehicle.z - fz * camDist;
    camera.position.x += (targetCamX - camera.position.x) * 0.1;
    camera.position.z += (targetCamZ - camera.position.z) * 0.1;
    camera.position.y += (camHeight - camera.position.y) * 0.1;
    camera.lookAt(vehicle.x, 1, vehicle.z);
  }

  // Fade out tire smoke particles
  for (var i = particles.length - 1; i >= 0; i--) {
    var p = particles[i]; p.life -= dt * 1.5;
    p.mesh.material.opacity = p.life * 0.4;
    p.mesh.scale.setScalar(1 + (1 - p.life) * 2);
    if (p.life <= 0) { scene.remove(p.mesh); particles.splice(i, 1); }
  }

  renderer.render(scene, camera);
}

updateHUD();
tick();

window.addEventListener('resize', function() {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
