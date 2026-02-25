// =============================
// Radio Page
// - Fetch stations from MP3Quran radios endpoint
// - Play/Pause audio stream
// =============================

const BG_IMAGES = [
  "https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=1600&q=60",
  "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1600&q=60",
  "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1600&q=60"
];
const bgOverlay = document.querySelector(".bg-overlay");
let bgIndex = 0;
setInterval(() => {
  bgIndex = (bgIndex + 1) % BG_IMAGES.length;
  bgOverlay.style.backgroundImage = `url("${BG_IMAGES[bgIndex]}")`;
}, 15000);

const stationSelect = document.getElementById("stationSelect");
const playBtn = document.getElementById("playBtn");
const stopBtn = document.getElementById("stopBtn");
const audio = document.getElementById("audio");
const stationName = document.getElementById("stationName");
const radioHint = document.getElementById("radioHint");

let stations = [];

async function loadStations(){
  try{
    // MP3Quran radios API v3
    const url = "https://mp3quran.net/api/v3/radios?language=ar";
    const res = await fetch(url);
    const json = await res.json();
    stations = json.radios || [];

    stationSelect.innerHTML = "";
    if(!stations.length){
      stationSelect.innerHTML = `<option value="">لا توجد محطات متاحة</option>`;
      return;
    }

    stations.slice(0, 120).forEach((st, idx) => {
      const opt = document.createElement("option");
      opt.value = st.url;
      opt.textContent = st.name || `Station ${idx+1}`;
      stationSelect.appendChild(opt);
    });

    stationName.textContent = stationSelect.options[stationSelect.selectedIndex]?.textContent || "—";
    radioHint.textContent = "✅ تم تحميل المحطات. اختر محطة ثم اضغط تشغيل.";
  }catch(err){
    stationSelect.innerHTML = `<option value="">تعذر تحميل المحطات</option>`;
    radioHint.textContent = "حدث خطأ أثناء تحميل المحطات. حاول لاحقًا.";
    console.error(err);
  }
}

function setStation(url, name){
  audio.src = url;
  stationName.textContent = name || "—";
}

stationSelect.addEventListener("change", () => {
  const url = stationSelect.value;
  const name = stationSelect.options[stationSelect.selectedIndex]?.textContent;
  if(url) setStation(url, name);
});

playBtn.addEventListener("click", async () => {
  const url = stationSelect.value;
  if(!url){
    radioHint.textContent = "اختر محطة أولاً.";
    return;
  }

  const name = stationSelect.options[stationSelect.selectedIndex]?.textContent;
  setStation(url, name);

  try{
    await audio.play();
    radioHint.textContent = "🔊 تشغيل…";
  }catch(err){
    radioHint.textContent = "المتصفح منع التشغيل التلقائي. اضغط تشغيل مرة أخرى.";
    console.error(err);
  }
});

stopBtn.addEventListener("click", () => {
  audio.pause();
  radioHint.textContent = "⏸ تم الإيقاف.";
});

audio.addEventListener("error", () => {
  radioHint.textContent = "تعذر تشغيل هذه المحطة. جرّب محطة أخرى.";
});

loadStations();
