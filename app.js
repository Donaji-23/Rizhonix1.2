const titles = {
  dashboard: "Panel general",
  captacion: "Ciclo de captación",
  riego: "Riego inteligente",
  energia: "Energía y conversor",
  prototipo: "Prototipo regional",
  historial: "Historial operativo"
};

const config = {
  tankCapacity: 20,
  ratePerHour: 20 / 12,
  soilMin: 44,
  soilTarget: 62,
  normalTickMs: 1800,
  acceleratedMultiplier: 38,
  normalMultiplier: 6
};

const state = {
  liters: 12.6,
  humidity: 48,
  ambientHumidity: 74,
  temperature: 27.8,
  batteryOne: 92,
  batteryTwo: 90,
  captureOn: true,
  irrigationOn: false,
  accelerated: false,
  consumptionLast: 0,
  cycleHour: 7.56,
  events: []
};

let timer = null;
let irrigationTimer = null;
let chartHistory = [
  {hour: 0, liters: 0},
  {hour: 2, liters: 3.3},
  {hour: 4, liters: 6.7},
  {hour: 6, liters: 10.0},
  {hour: 7.56, liters: 12.6}
];

const $ = id => document.getElementById(id);
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const formatL = n => n.toFixed(1) + " L";
const random = (min, max) => Math.random() * (max - min) + min;

function timestamp() {
  return new Intl.DateTimeFormat("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date());
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(showToast.t);
  showToast.t = setTimeout(() => toast.classList.remove("show"), 2800);
}

function event(module, detail, type="event-info") {
  state.events.unshift({ time: timestamp(), module, detail, type });
  state.events = state.events.slice(0, 12);
  renderEvents();
}

function renderEvents() {
  const rows = $("eventRows");
  if (!rows) return;
  rows.innerHTML = state.events.map(item => `<tr><td>${item.time}</td><td>${item.module}</td><td>${item.detail}</td><td class="${item.type}">${item.type === "event-stop" ? "Pausa" : item.type === "event-success" ? "Correcto" : "Activo"}</td></tr>`).join("");
}

function updateNavigation(pageId) {
  document.querySelectorAll(".screen").forEach(screen => screen.classList.toggle("active", screen.id === pageId));
  document.querySelectorAll(".nav-link").forEach(btn => btn.classList.toggle("active", btn.dataset.page === pageId));
  $("screenTitle").textContent = titles[pageId];
  $("sidebar").classList.remove("open");
}

function setCapture(on, message) {
  if (state.captureOn === on) return;
  state.captureOn = on;
  if (on) {
    event("Captación", message || "Se inicia un nuevo ciclo por disminución del nivel.", "event-success");
  } else {
    event("Captación", message || "Depósito lleno: captación detenida automáticamente.", "event-stop");
  }
}

function setIrrigation(on, manual=false) {
  if (on && state.liters < 1) {
    showToast("No hay agua suficiente almacenada para iniciar el riego.");
    return;
  }
  if (state.irrigationOn === on) return;
  state.irrigationOn = on;
  if (on) {
    state.consumptionLast = 0;
    event("Riego", manual ? "Riego manual iniciado desde la app." : "Riego automático activado por humedad baja.", "event-success");
    showToast("Riego activo: el agua captada se distribuye por goteo.");
  } else {
    event("Riego", `Riego finalizado. Consumo: ${state.consumptionLast.toFixed(1)} L.`, "event-info");
  }
}

function simulateTick() {
  const multiplier = state.accelerated ? config.acceleratedMultiplier : config.normalMultiplier;
  const simulatedHours = multiplier / 3600 * (config.normalTickMs / 1000);
  const captureIncrement = config.ratePerHour * simulatedHours;

  state.ambientHumidity = clamp(state.ambientHumidity + random(-0.4, 0.4), 68, 82);
  state.temperature = clamp(state.temperature + random(-0.08, 0.08), 25.5, 31.5);

  if (state.captureOn) {
    state.liters += captureIncrement;
    state.cycleHour += simulatedHours;
    state.batteryOne = clamp(state.batteryOne + random(-0.10, 0.05), 76, 98);
    state.batteryTwo = clamp(state.batteryTwo + random(-0.10, 0.05), 76, 98);
  } else {
    state.batteryOne = clamp(state.batteryOne + 0.03, 76, 98);
    state.batteryTwo = clamp(state.batteryTwo + 0.03, 76, 98);
  }

  if (state.irrigationOn) {
    const use = state.accelerated ? 0.21 : 0.07;
    state.liters -= use;
    state.consumptionLast += use;
    state.humidity += state.accelerated ? 1.35 : 0.55;
    if (state.humidity >= config.soilTarget || state.liters <= 0.35) {
      setIrrigation(false);
    }
  } else {
    state.humidity -= state.accelerated ? 0.05 : 0.02;
    if (state.humidity <= config.soilMin && state.liters >= 2) {
      setIrrigation(true, false);
    }
  }

  state.liters = clamp(state.liters, 0, config.tankCapacity);
  state.humidity = clamp(state.humidity, 38, 72);

  if (state.liters >= config.tankCapacity) {
    state.liters = config.tankCapacity;
    setCapture(false, "Nivel máximo alcanzado: 20 L. Condensador y conversor pausados.");
  } else if (state.liters < 19.2 && !state.captureOn) {
    setCapture(true, "Nivel descendió por uso de agua. Captación reiniciada automáticamente.");
  }

  updateChartHistory();
  render();
}

function updateChartHistory() {
  chartHistory.push({ hour: Math.min(12, state.cycleHour), liters: state.liters });
  if (chartHistory.length > 16) chartHistory.shift();
}

function drawChart() {
  const points = chartHistory.map(point => {
    const x = 50 + (point.hour / 12) * 565;
    const y = 236 - 52 - (point.liters / 20) * 156;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const line = $("waterLine");
  const area = $("waterArea");
  if (!line || !area || points.length === 0) return;
  line.setAttribute("points", points.join(" "));
  const first = points[0].split(",")[0];
  const last = points[points.length - 1].split(",")[0];
  area.setAttribute("d", `M ${points.join(" L ")} L ${last},184 L ${first},184 Z`);
}

function render() {
  const percent = (state.liters / config.tankCapacity) * 100;
  const remainingHours = Math.max(0, (config.tankCapacity - state.liters) / config.ratePerHour);
  const h = Math.floor(remainingHours);
  const m = Math.round((remainingHours - h) * 60);
  const captureText = state.captureOn ? "ACTIVA" : "PAUSADA";
  const full = state.liters >= config.tankCapacity - 0.01;

  $("lastUpdate").textContent = timestamp();
  $("waterLiters").textContent = state.liters.toFixed(1);
  $("tankPercent").textContent = Math.round(percent) + "% del depósito";
  $("captureState").textContent = captureText;
  $("soilHumidity").textContent = Math.round(state.humidity);
  $("soilLabel").textContent = state.irrigationOn ? "Riego en progreso" : state.humidity <= config.soilMin + 3 ? "Próximo a activar riego" : "Nivel adecuado";
  $("energyState").textContent = state.captureOn ? "OPERANDO" : "EN ESPERA";

  $("tankWater").style.height = percent + "%";
  $("tankCenter").textContent = formatL(state.liters);
  $("cycleBadge").className = "badge " + (full ? "full" : "active");
  $("cycleBadge").textContent = full ? "Depósito lleno" : "Captando";
  $("levelSwitch").textContent = full ? "Paro ejecutado" : "Sensor listo";

  $("condenserText").textContent = state.captureOn ? "Captando" : "Detenido";
  $("depositText").textContent = formatL(state.liters);
  ["captureNode","converterNode"].forEach(id => {
    $(id).classList.toggle("running", state.captureOn);
    $(id).classList.toggle("paused", !state.captureOn);
  });
  ["captureConnector","tankConnector"].forEach(id => $(id).classList.toggle("running", state.captureOn));
  $("systemPulse").classList.toggle("stopped", !state.captureOn);
  $("operationMessage").textContent = state.captureOn
    ? "El condensador está extrayendo humedad ambiental y almacenando agua."
    : "Depósito lleno: la captación se detuvo automáticamente hasta utilizar agua.";

  $("gaugeFill").style.width = percent + "%";
  $("gaugeLabel").textContent = `${state.liters.toFixed(1)} L / 20 L`;
  $("captureLargeBadge").className = "badge " + (full ? "full" : "active");
  $("captureLargeBadge").textContent = full ? "Detenido por nivel" : "Captando";
  $("ambientHumidity").textContent = state.ambientHumidity.toFixed(0) + "%";
  $("temperature").textContent = state.temperature.toFixed(1) + " °C";
  $("timeRemaining").textContent = full ? "Ciclo completado" : `${h} h ${m.toString().padStart(2,"0")} min`;

  $("stepStop").classList.toggle("current", full);
  $("stepRestart").classList.toggle("active", !state.captureOn && state.irrigationOn);

  $("soilBig").textContent = Math.round(state.humidity) + "%";
  $("soilBar").style.width = state.humidity + "%";
  $("irrigationBadge").className = "badge " + (state.irrigationOn ? "active" : "waiting");
  $("irrigationBadge").textContent = state.irrigationOn ? "Regando" : "En espera";
  $("soilRecommendation").textContent = state.irrigationOn
    ? "Riego activo: la humedad aumenta gradualmente y la bomba utiliza agua del depósito."
    : "El suelo mantiene humedad suficiente. El riego se activará al llegar al umbral.";
  $("availableForIrrigation").textContent = formatL(state.liters);
  $("lastUsage").textContent = formatL(state.consumptionLast);
  $("pumpStatus").textContent = state.irrigationOn ? "Encendida" : "Apagada";
  $("valvesStatus").textContent = state.irrigationOn ? "Abiertas" : "Cerradas";
  $("cropRow").classList.toggle("watering", state.irrigationOn);
  $("dripMessage").textContent = state.irrigationOn ? "Goteo activo: aplicación directa a la zona de raíces." : "Sistema listo para distribuir agua captada.";
  $("valveStatus").textContent = state.irrigationOn ? "Válvulas abiertas" : "Válvulas cerradas";
  $("controlDetail").textContent = state.irrigationOn ? "Bomba activa y distribución por goteo." : "El agua se conserva en el depósito.";

  $("converterEnergyUnit").classList.toggle("paused", !state.captureOn);
  $("fridgeEnergyUnit").classList.toggle("paused", !state.captureOn);
  $("converterStatus").textContent = state.captureOn ? "Encendido · DC → AC" : "En pausa";
  $("fridgeStatus").textContent = state.captureOn ? "Captando agua" : "Detenido por nivel alto";
  $("batteryOne").textContent = Math.round(state.batteryOne) + "%";
  $("batteryTwo").textContent = Math.round(state.batteryTwo) + "%";
  $("batteryOneBar").style.width = state.batteryOne + "%";
  $("batteryTwoBar").style.width = state.batteryTwo + "%";

  drawChart();
}

document.querySelectorAll(".nav-link").forEach(btn => {
  btn.addEventListener("click", () => updateNavigation(btn.dataset.page));
});
$("hamburger").addEventListener("click", () => $("sidebar").classList.toggle("open"));
$("accelerateBtn").addEventListener("click", () => {
  state.accelerated = !state.accelerated;
  $("accelerateBtn").textContent = state.accelerated ? "Velocidad normal" : "Acelerar ciclo";
  showToast(state.accelerated ? "Visualización acelerada del ciclo activada." : "Velocidad normal activada.");
});
$("waterNowBtn").addEventListener("click", () => setIrrigation(!state.irrigationOn, true));
$("manualIrrigationBtn").addEventListener("click", () => setIrrigation(!state.irrigationOn, true));
$("resetBtn").addEventListener("click", () => {
  state.liters = 0;
  state.cycleHour = 0;
  state.captureOn = true;
  state.irrigationOn = false;
  state.consumptionLast = 0;
  chartHistory = [{hour:0, liters:0}];
  event("Ciclo", "Ciclo reiniciado: depósito vacío y captación activa.", "event-success");
  render();
  showToast("Nuevo ciclo iniciado.");
});
$("clearEventsBtn").addEventListener("click", () => {
  state.events = [];
  event("Sistema", "Registro operativo reiniciado.", "event-info");
});
event("Sistema", "Panel web iniciado. Todos los módulos disponibles.", "event-success");
event("Captación", "Condensador operando: almacenamiento en curso.", "event-success");
render();
timer = setInterval(simulateTick, config.normalTickMs);
