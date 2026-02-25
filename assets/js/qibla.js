// =============================
// Qibla Page
// - Get location
// - Get qibla direction from AlAdhan Qibla API
// - Use DeviceOrientation for compass heading if available
// =============================

const BG_IMAGES = [
  "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1600&q=60",
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=60",
  "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1600&q=60"
];
const bgOverlay = document.querySelector(".bg-overlay");
let bgIndex = 0;
setInterval(() => {
  bgIndex = (bgIndex + 1) % BG_IMAGES.length;
  bgOverlay.style.backgroundImage = `url("${BG_IMAGES[bgIndex]}")`;
}, 15000);

const qiblaLoc = document.getElementById("qiblaLoc");
const qiblaLocateBtn = document.getElementById("qiblaLocateBtn");
const needle = document.getElementById("needle");
const qiblaDegEl = document.getElementById("qiblaDeg");
const deviceDegEl = document.getElementById("deviceDeg");
const sensorHint = document.getElementById("sensorHint");

let qiblaDirection = null;     // degrees from North
let deviceHeading = null;      // degrees from North

function getGeoPosition(){
  return new Promise((resolve, reject) => {
    if(!navigator.geolocation) return reject(new Error("Geolocation not supported"));
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 60000
    });
  });
}

async function reverseGeocode(lat, lon){
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=10&addressdetails=1`;
  const res = await fetch(url, { headers: { "Accept": "application/json" } });
  const json = await res.json();
  const addr = json.address || {};
  const city = addr.city || addr.town || addr.village || addr.state || "Unknown";
  const country = addr.country || "Unknown";
  return { city, country };
}

function normalizeDeg(d){
  let x = d % 360;
  if(x < 0) x += 360;
  return x;
}

function updateNeedle(){
  if(qiblaDirection == null) return;

  // If we have device heading, rotate needle relative to device
  // needle points to (qibla - heading)
  const rot = deviceHeading == null ? qiblaDirection : normalizeDeg(qiblaDirection - deviceHeading);
  needle.style.transform = `translate(-50%,-92%) rotate(${rot}deg)`;

  qiblaDegEl.textContent = `${Math.round(qiblaDirection)}`;
  deviceDegEl.textContent = deviceHeading == null ? "—" : `${Math.round(deviceHeading)}`;
}

async function fetchQibla(lat, lon){
  // AlAdhan: /v1/qibla/{lat}/{lon}
  const url = `https://api.aladhan.com/v1/qibla/${encodeURIComponent(lat)}/${encodeURIComponent(lon)}`;
  const res = await fetch(url);
  const json = await res.json();
  if(!json || json.code !== 200) throw new Error("Qibla API error");
  qiblaDirection = Number(json.data.direction);
  updateNeedle();
}

async function locate(){
  try{
    qiblaLoc.textContent = "جارٍ تحديد موقعك…";
    const pos = await getGeoPosition();
    const { latitude, longitude } = pos.coords;

    const place = await reverseGeocode(latitude, longitude);
    qiblaLoc.textContent = `📍 ${place.city} — ${place.country}`;

    await fetchQibla(latitude, longitude);
  }catch(err){
    qiblaLoc.textContent = "تعذر تحديد الموقع. تأكد من أذونات الموقع.";
    console.error(err);
  }
}

qiblaLocateBtn.addEventListener("click", locate);

// Device Orientation (Compass)
async function enableCompass(){
  try{
    if(typeof DeviceOrientationEvent === "undefined"){
      sensorHint.textContent = "جهازك لا يدعم حساس الاتجاه. سيتم عرض زاوية القبلة فقط.";
      return;
    }

    // iOS needs permission
    if(typeof DeviceOrientationEvent.requestPermission === "function"){
      const state = await DeviceOrientationEvent.requestPermission();
      if(state !== "granted"){
        sensorHint.textContent = "تم رفض إذن الحساس. سيتم عرض زاوية القبلة فقط.";
        return;
      }
    }

    window.addEventListener("deviceorientationabsolute", onOrientation, true);
    window.addEventListener("deviceorientation", onOrientation, true);
    sensorHint.textContent = "✅ تم تفعيل البوصلة — حرّك الهاتف ببطء للحصول على قراءة أدق.";
  }catch(err){
    sensorHint.textContent = "تعذر تفعيل البوصلة. سيتم عرض زاوية القبلة فقط.";
    console.error(err);
  }
}

function onOrientation(e){
  // Best-effort heading extraction:
  // Some browsers provide webkitCompassHeading (iOS Safari)
  if(typeof e.webkitCompassHeading === "number"){
    deviceHeading = normalizeDeg(e.webkitCompassHeading);
    updateNeedle();
    return;
  }

  // Otherwise use alpha (0..360) as an approximation
  if(typeof e.alpha === "number"){
    deviceHeading = normalizeDeg(e.alpha);
    updateNeedle();
  }
}

locate();
enableCompass();
