// =============================
// Home Page (Prayer Times)
// - AlAdhan timingsByCity API
// - Geolocation + reverse geocode
// - Next prayer + countdown
// - Auto-changing background
// =============================

const BG_IMAGES = [
  "https://images.unsplash.com/photo-1441974231531-c6227db76b6e?auto=format&fit=crop&w=1600&q=60",
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=60",
  "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1600&q=60",
  "https://images.unsplash.com/photo-1473773508845-188df298d2d1?auto=format&fit=crop&w=1600&q=60",
  "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1600&q=60"
];

const bgOverlay = document.querySelector(".bg-overlay");
let bgIndex = 0;

function rotateBackground(){
  bgIndex = (bgIndex + 1) % BG_IMAGES.length;
  bgOverlay.style.opacity = ".12";
  setTimeout(() => {
    bgOverlay.style.backgroundImage = `url("${BG_IMAGES[bgIndex]}")`;
    bgOverlay.style.opacity = ".22";
  }, 400);
}
setInterval(rotateBackground, 14000);

// Popup first visit
const popupBackdrop = document.getElementById("popupBackdrop");
const closePopup = document.getElementById("closePopup");

(function firstVisitPopup(){
  const key = "prayer_site_first_visit_done";
  if(!localStorage.getItem(key)){
    popupBackdrop.classList.add("show");
    popupBackdrop.setAttribute("aria-hidden", "false");
    localStorage.setItem(key, "1");
  }
})();
closePopup?.addEventListener("click", () => {
  popupBackdrop.classList.remove("show");
  popupBackdrop.setAttribute("aria-hidden", "true");
});

const els = {
  locationText: document.getElementById("locationText"),
  gregDate: document.getElementById("gregDate"),
  hijriDate: document.getElementById("hijriDate"),
  cityInput: document.getElementById("cityInput"),
  countryInput: document.getElementById("countryInput"),
  methodSelect: document.getElementById("methodSelect"),
  searchBtn: document.getElementById("searchBtn"),
  useMyLocation: document.getElementById("useMyLocation"),
  timesList: document.getElementById("timesList"),
  nextPrayerName: document.getElementById("nextPrayerName"),
  nextPrayerTime: document.getElementById("nextPrayerTime"),
  countdown: document.getElementById("countdown"),
  hintText: document.getElementById("hintText"),
};

const PRAYERS_ORDER = [
  { key: "Fajr", label: "الفجر" },
  { key: "Sunrise", label: "الشروق" },
  { key: "Dhuhr", label: "الظهر" },
  { key: "Asr", label: "العصر" },
  { key: "Maghrib", label: "المغرب" },
  { key: "Isha", label: "العشاء" }
];

let countdownTimer = null;
let currentTimings = null;
let currentCityCountry = null;

function pad2(n){ return String(n).padStart(2,"0"); }

function parseTimeToDate(timeStr, baseDate = new Date()){
  // timeStr format like "04:12" or "04:12 (EET)" sometimes
  const clean = (timeStr || "").split(" ")[0].trim();
  const [hh, mm] = clean.split(":").map(Number);
  const d = new Date(baseDate);
  d.setHours(hh || 0, mm || 0, 0, 0);
  return d;
}

function formatRemaining(ms){
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
}

function renderTimes(timings, nextKey){
  els.timesList.innerHTML = "";
  PRAYERS_ORDER.forEach(p => {
    const row = document.createElement("div");
    row.className = "time-row" + (p.key === nextKey ? " next" : "");
    row.innerHTML = `
      <div class="time-name">${p.label}</div>
      <div class="time-val">${(timings[p.key] || "—").split(" ")[0]}</div>
    `;
    els.timesList.appendChild(row);
  });
}

function getNextPrayer(timings){
  const now = new Date();
  // create list of prayer times for today
  const todayTimes = PRAYERS_ORDER.map(p => ({
    ...p,
    date: parseTimeToDate(timings[p.key], now)
  }));

  // find next prayer today
  const nextToday = todayTimes.find(t => t.date.getTime() > now.getTime());

  if(nextToday){
    return { name: nextToday.label, key: nextToday.key, at: nextToday.date };
  }

  // otherwise next is tomorrow Fajr
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  const fajr = parseTimeToDate(timings["Fajr"], tomorrow);
  return { name: "الفجر", key: "Fajr", at: fajr, isTomorrow: true };
}

function startCountdown(next){
  if(countdownTimer) clearInterval(countdownTimer);

  const tick = () => {
    const now = new Date();
    const diff = next.at.getTime() - now.getTime();
    els.countdown.textContent = formatRemaining(diff);
    if(diff <= 0){
      // refresh once it hits (best effort)
      clearInterval(countdownTimer);
      if(currentCityCountry){
        fetchPrayerTimesByCity(currentCityCountry.city, currentCityCountry.country, els.methodSelect.value);
      }
    }
  };

  tick();
  countdownTimer = setInterval(tick, 1000);
}

async function fetchPrayerTimesByCity(city, country, method="5"){
  try{
    els.locationText.textContent = `📍 ${city} — ${country}`;
    els.hintText.textContent = "جارٍ تحميل المواقيت…";

    const url =
      `https://api.aladhan.com/v1/timingsByCity?city=${encodeURIComponent(city)}&country=${encodeURIComponent(country)}&method=${encodeURIComponent(method)}`;

    const res = await fetch(url);
    const json = await res.json();

    if(!json || json.code !== 200){
      throw new Error("API error");
    }

    const timings = json.data.timings;
    const dateG = json.data.date?.gregorian;
    const dateH = json.data.date?.hijri;

    els.gregDate.textContent = `📅 ${dateG?.weekday?.ar || ""} ${dateG?.date || ""}`;
    els.hijriDate.textContent = `🗓️ ${dateH?.weekday?.ar || ""} ${dateH?.date || ""} هـ`;

    currentTimings = timings;
    currentCityCountry = { city, country };

    const next = getNextPrayer(timings);
    els.nextPrayerName.textContent = next.name;
    els.nextPrayerTime.textContent = `الوقت: ${pad2(next.at.getHours())}:${pad2(next.at.getMinutes())}`;

    renderTimes(timings, next.key);
    startCountdown(next);

    els.hintText.textContent = next.isTomorrow
      ? "انتهت مواقيت اليوم — الصلاة القادمة فجر الغد."
      : "تم إبراز الصلاة القادمة تلقائيًا.";
  }catch(err){
    els.hintText.textContent = "حدث خطأ أثناء تحميل المواقيت. جرّب مدينة/دولة أخرى.";
    console.error(err);
  }
}

// Reverse geocode via OpenStreetMap Nominatim (no key)
async function reverseGeocode(lat, lon){
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&zoom=10&addressdetails=1`;
  const res = await fetch(url, { headers: { "Accept": "application/json" } });
  const json = await res.json();
  const addr = json.address || {};
  const city = addr.city || addr.town || addr.village || addr.state || "Unknown";
  const country = addr.country || "Unknown";
  const display = json.display_name || `${city}, ${country}`;
  return { city, country, display };
}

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

async function useMyLocation(){
  try{
    els.locationText.textContent = "جارٍ تحديد موقعك…";
    const pos = await getGeoPosition();
    const { latitude, longitude } = pos.coords;

    const place = await reverseGeocode(latitude, longitude);
    els.locationText.textContent = `📍 ${place.city} — ${place.country}`;
    els.cityInput.value = place.city;
    els.countryInput.value = place.country;

    fetchPrayerTimesByCity(place.city, place.country, els.methodSelect.value);
  }catch(err){
    els.locationText.textContent = "لم نتمكن من تحديد الموقع. استخدم البحث اليدوي.";
    console.error(err);
  }
}

els.searchBtn.addEventListener("click", () => {
  const city = els.cityInput.value.trim();
  const country = els.countryInput.value.trim();
  if(!city || !country){
    els.hintText.textContent = "من فضلك أدخل المدينة والدولة.";
    return;
  }
  fetchPrayerTimesByCity(city, country, els.methodSelect.value);
});

els.useMyLocation.addEventListener("click", useMyLocation);

// First load: try geolocation, fallback to a sensible default
useMyLocation().catch(() => {
  els.cityInput.value = "Alexandria";
  els.countryInput.value = "Egypt";
  fetchPrayerTimesByCity("Alexandria", "Egypt", els.methodSelect.value);
});
