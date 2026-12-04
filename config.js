// Game Configuration and Data Stores
const CONFIG = {
  MAP: {
    width: 2048,  // Map size is larger than view screen for camera scrolling
    height: 2048,
    trackWidth: 140,
    innerColor: "#1b202c",
    outerColor: "#11151e"
  },
  CARS: [
    { id: "hachiroku", name: "Hachi-Roku E86", price: 0, color: "#e2e8f0", accel: 0.24, turn: 0.045, grip: 0.91, multiplier: 1.0 },
    { id: "s15", name: "Silvia S15 Spec", price: 800, color: "#06b6d4", accel: 0.29, turn: 0.048, grip: 0.92, multiplier: 1.4 },
    { id: "rx7", name: "Rotary FD3S", price: 2200, color: "#f59e0b", accel: 0.35, turn: 0.052, grip: 0.93, multiplier: 2.0 },
    { id: "skyline", name: "R34 Godzilla", price: 5000, color: "#6366f1", accel: 0.42, turn: 0.055, grip: 0.94, multiplier: 2.8 }
  ]
};

// Local storage helpers to retain car collection progress
function loadGameData() {
  const saved = localStorage.getItem("drift_legends_save");
  if (saved) {
    try { return JSON.parse(saved); } catch(e) { console.error(e); }
  }
  return { cash: 200, ownedCars: ["hachiroku"], currentCarId: "hachiroku" };
}

function saveGameData(data) {
  localStorage.setItem("drift_legends_save", JSON.stringify(data));
}

