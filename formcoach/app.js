import { FilesetResolver, PoseLandmarker, DrawingUtils } from './vendor/vision_bundle.mjs';

const $ = id => document.getElementById(id);
const store = {
  get(k, d) { try { const v = localStorage.getItem('formcoach.' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('formcoach.' + k, JSON.stringify(v)); } catch {} }
};
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- text ---------- */
const T = {
  zh: { tag: '看示範、開鏡頭或上傳練習影片，即時糾正姿勢、自動數次數', lib: '動作庫', coach: '教練模式：新增動作', fName: '動作名稱', fYt: 'YouTube 連結（可留空）', fJoint: '主要看的關節角度', fMin: '最低點下限°', fMax: '最低點上限°', fCue: '不夠低時的提示', save: '儲存動作', coachNote: '也可以先上傳你的示範影片，按「從示範影片取角度」自動帶入範圍。', noDemo: '這個動作還沒有示範影片，可以貼 YouTube 連結或上傳教練影片', upDemo: '上傳教練示範影片', calib: '從示範影片取角度', camHint: '按「開鏡頭」或上傳一段自己練習的影片', cam: '開鏡頭', camOff: '關鏡頭', upPractice: '或上傳練習影片', reset: '重算次數', reps: '次數', score: '姿勢分數', hr: '心率（裝置）', cueIdle: '準備好就開始，側面對鏡頭效果最好', devT: '外部裝置接口', devNote: '所有裝置都轉成同一種格式：{source, t, joints:{名稱:{angle}}, hr}。裝置給的數字會優先於鏡頭。', bleHr: '藍牙心率帶', bleImu: '藍牙姿勢感測器', sim: '模擬裝置', simOff: '停止模擬', ws: 'WebSocket 裝置網址', conn: '連線', logT: '訓練紀錄', when: '時間', ex: '動作', saveSet: '記錄這一組', disc: '這是姿勢提醒工具，不是醫療器材，不能取代專業教練或醫師指導。',
    loading: '載入姿勢模型中…', ready: '姿勢模型已就緒', failed: '姿勢模型載入失敗：', camFail: '這個頁面無法使用鏡頭（例如在預覽框內），請改用「上傳練習影片」，或把網站放到自己的網址上。', noBody: '畫面裡找不到完整身體，退後一點讓全身入鏡', good: '很好！這一下姿勢正確', tooDeep: '太低了，控制在範圍內就好', ytFind: '在 YouTube 找示範影片', ytOpen: '在 YouTube 開啟', calibNeed: '先上傳一段教練示範影片', calibRun: '分析示範影片中…', calibDone: '已從示範影片取得最低點範圍：', noBt: '這個瀏覽器不支援 Web Bluetooth（iPhone Safari 不支援，請用 Android 或電腦版 Chrome）', saved: '已儲存', del: '刪除',
    j: { knee: '膝蓋角度', hip: '髖部角度', elbow: '手肘角度', shoulder: '肩膀角度', body: '身體直線', lean: '上身前傾' } },
  en: { tag: 'Watch the demo, turn on your camera or upload a practice clip — get live form cues and automatic rep counts', lib: 'Exercise library', coach: 'Coach mode: add an exercise', fName: 'Exercise name', fYt: 'YouTube link (optional)', fJoint: 'Main joint angle to track', fMin: 'Bottom range min°', fMax: 'Bottom range max°', fCue: 'Cue when not deep enough', save: 'Save exercise', coachNote: 'Or upload your own demo video and press “Read angles from demo” to fill the range automatically.', noDemo: 'No demo video yet — paste a YouTube link or upload a coach video', upDemo: 'Upload a coach demo video', calib: 'Read angles from demo', camHint: 'Press “Camera” or upload a clip of yourself training', cam: 'Camera', camOff: 'Stop camera', upPractice: 'or upload a practice clip', reset: 'Reset reps', reps: 'Reps', score: 'Form score', hr: 'Heart rate (device)', cueIdle: 'Ready when you are — side-on to the camera works best', devT: 'Device port', devNote: 'Every device is converted to one format: {source, t, joints:{name:{angle}}, hr}. Device readings take priority over the camera.', bleHr: 'Bluetooth heart-rate strap', bleImu: 'Bluetooth form sensor', sim: 'Simulated device', simOff: 'Stop simulation', ws: 'WebSocket device URL', conn: 'Connect', logT: 'Training log', when: 'Time', ex: 'Exercise', saveSet: 'Log this set', disc: 'A form reminder tool, not a medical device. It does not replace a qualified coach or doctor.',
    loading: 'Loading pose model…', ready: 'Pose model ready', failed: 'Pose model failed to load: ', camFail: 'The camera is not available on this page (for example inside a preview frame). Upload a practice clip instead, or host the app on your own site.', noBody: 'Can’t see your whole body — step back so you are fully in frame', good: 'Nice — that rep was in range', tooDeep: 'Too deep — stay inside the range', ytFind: 'Find a demo on YouTube', ytOpen: 'Open on YouTube', calibNeed: 'Upload a coach demo video first', calibRun: 'Analysing demo video…', calibDone: 'Bottom range taken from the demo: ', noBt: 'This browser has no Web Bluetooth (iPhone Safari lacks it; use Chrome on Android or desktop)', saved: 'Saved', del: 'Delete',
    j: { knee: 'Knee angle', hip: 'Hip angle', elbow: 'Elbow angle', shoulder: 'Shoulder angle', body: 'Body line', lean: 'Torso lean' } }
};
let lang = store.get('lang', 'zh');
const t = k => T[lang][k] ?? k;
const L = v => typeof v === 'string' ? v : (v[lang] ?? v.zh ?? v.en);

/* ---------- exercises ---------- */
const BUILTIN = [
  { id: 'squat', name: { zh: '深蹲', en: 'Squat' }, tags: { zh: '腿・臀｜徒手', en: 'Legs · glutes | bodyweight' }, yt: '', search: 'bodyweight squat form',
    primary: 'knee', bottom: [70, 100], top: 160,
    checks: [{ joint: 'lean', max: 50, cue: { zh: '上身太前傾，胸口抬起、背打直', en: 'Chest up — you are leaning too far forward' } }],
    cueLow: { zh: '再蹲低一點，大腿接近平行地面', en: 'Go lower — aim for thighs near parallel' } },
  { id: 'pushup', name: { zh: '伏地挺身', en: 'Push-up' }, tags: { zh: '胸・手臂｜徒手', en: 'Chest · arms | bodyweight' }, yt: '', search: 'push up proper form',
    primary: 'elbow', bottom: [60, 100], top: 155,
    checks: [{ joint: 'body', min: 155, cue: { zh: '屁股掉下去或翹太高，身體保持一直線', en: 'Keep a straight line — hips are sagging or piking' } }],
    cueLow: { zh: '再往下一點，胸口靠近地板', en: 'Lower your chest closer to the floor' } },
  { id: 'lunge', name: { zh: '弓箭步', en: 'Lunge' }, tags: { zh: '腿・平衡｜徒手', en: 'Legs · balance | bodyweight' }, yt: '', search: 'forward lunge form',
    primary: 'knee', bottom: [75, 110], top: 160,
    checks: [{ joint: 'lean', max: 25, cue: { zh: '上身保持直立，不要往前倒', en: 'Stay upright — don’t tip forward' } }],
    cueLow: { zh: '後膝再往下，前膝約 90 度', en: 'Drop the back knee — front knee about 90°' } }
];
let custom = store.get('custom', []);
const all = () => BUILTIN.concat(custom);
let cur = all().find(e => e.id === store.get('cur', 'squat')) || BUILTIN[0];

/* ---------- geometry ---------- */
const P = { ls: 11, rs: 12, le: 13, re: 14, lw: 15, rw: 16, lh: 23, rh: 24, lk: 25, rk: 26, la: 27, ra: 28 };
function ang(a, b, c) {
  const v1 = [a.x - b.x, a.y - b.y], v2 = [c.x - b.x, c.y - b.y];
  const d = (v1[0] * v2[0] + v1[1] * v2[1]) / (Math.hypot(...v1) * Math.hypot(...v2) || 1);
  return Math.acos(Math.max(-1, Math.min(1, d))) * 180 / Math.PI;
}
function angles(lm, w, h) {
  const p = i => ({ x: lm[i].x * w, y: lm[i].y * h, v: lm[i].visibility ?? 1 });
  const side = (p(P.lh).v + p(P.lk).v + p(P.la).v + p(P.le).v) >= (p(P.rh).v + p(P.rk).v + p(P.ra).v + p(P.re).v) ? 'l' : 'r';
  const g = k => p(P[side + k]);
  const S = g('s'), E = g('e'), W = g('w'), H = g('h'), K = g('k'), A = g('a');
  const lean = Math.atan2(Math.abs(S.x - H.x), Math.abs(H.y - S.y)) * 180 / Math.PI;
  const vis = Math.min(S.v, H.v, K.v);
  return { knee: ang(H, K, A), hip: ang(S, H, K), elbow: ang(S, E, W), shoulder: ang(E, S, H), body: ang(S, H, A), lean, vis };
}

/* ---------- device hub: one format for every device ---------- */
const dev = { joints: {}, hr: null, t: 0, src: '' };
const hub = {
  push(m) {
    if (!m || typeof m !== 'object') return;
    dev.t = performance.now(); dev.src = String(m.source || 'device');
    if (m.joints && typeof m.joints === 'object') for (const [k, v] of Object.entries(m.joints)) if (v && isFinite(v.angle)) dev.joints[k] = { angle: +v.angle, t: dev.t };
    if (isFinite(m.hr)) dev.hr = +m.hr;
    $('hr').textContent = dev.hr ?? '–';
    $('devLog').textContent = JSON.stringify(m);
  },
  angle(name) { const j = dev.joints[name]; return j && performance.now() - j.t < 1000 ? j.angle : null; }
};
window.FormCoachDevice = hub; // other code (e.g. a native wrapper) can call FormCoachDevice.push({...})

$('bleHr').onclick = async () => {
  if (!navigator.bluetooth) return devMsg(t('noBt'));
  try {
    const d = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }] });
    const s = await (await d.gatt.connect()).getPrimaryService('heart_rate');
    const c = await s.getCharacteristic('heart_rate_measurement');
    c.addEventListener('characteristicvaluechanged', e => { const v = e.target.value; const hr = v.getUint8(0) & 1 ? v.getUint16(1, true) : v.getUint8(1); hub.push({ source: 'ble-hr', t: Date.now(), hr }); });
    await c.startNotifications(); devMsg(d.name || 'BLE HR');
  } catch (e) { devMsg(e.message); }
};
// Form sensor: an ESP32 + IMU board sends JSON lines in the unified format over the Nordic UART service
const NUS = '6e400001-b5a3-f393-e0a9-e50e24dcca9e', NUS_TX = '6e400003-b5a3-f393-e0a9-e50e24dcca9e';
$('bleImu').onclick = async () => {
  if (!navigator.bluetooth) return devMsg(t('noBt'));
  try {
    const d = await navigator.bluetooth.requestDevice({ filters: [{ services: [NUS] }] });
    const c = await (await (await d.gatt.connect()).getPrimaryService(NUS)).getCharacteristic(NUS_TX);
    let buf = '';
    c.addEventListener('characteristicvaluechanged', e => { buf += new TextDecoder().decode(e.target.value); let i; while ((i = buf.indexOf('\n')) >= 0) { try { hub.push(JSON.parse(buf.slice(0, i))); } catch {} buf = buf.slice(i + 1); } });
    await c.startNotifications(); devMsg(d.name || 'BLE sensor');
  } catch (e) { devMsg(e.message); }
};
$('wsBtn').onclick = () => {
  try { const ws = new WebSocket($('wsUrl').value.trim()); ws.onmessage = e => { try { hub.push(JSON.parse(e.data)); } catch {} }; ws.onopen = () => devMsg('WebSocket OK'); ws.onerror = () => devMsg('WebSocket error'); }
  catch (e) { devMsg(e.message); }
};
let simT = null;
$('sim').onclick = () => {
  if (simT) { clearInterval(simT); simT = null; $('sim').textContent = t('sim'); return; }
  const t0 = performance.now();
  simT = setInterval(() => { const s = (performance.now() - t0) / 1000; const a = 130 + 45 * Math.cos(s * 2 * Math.PI / 3); hub.push({ source: 'simulator', t: Date.now(), joints: { [cur.primary]: { angle: Math.round(a) } }, hr: Math.round(110 + 10 * Math.sin(s / 4)) }); }, 100);
  $('sim').textContent = t('simOff');
};
function devMsg(s) { $('devLog').textContent = s; }

/* ---------- pose model ---------- */
let pose = null, lastTs = -1;
(async () => {
  try {
    const base = new URL('./vendor/wasm', import.meta.url).href;
    const files = await FilesetResolver.forVisionTasks(base);
    pose = await PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: new URL('./models/pose_landmarker_lite.task', import.meta.url).href, delegate: 'CPU' }, runningMode: 'VIDEO', numPoses: 1 });
    $('status').textContent = t('ready');
  } catch (e) { $('status').textContent = t('failed') + (e.message || e); console.error(e); }
})();

/* ---------- rep logic ---------- */
const rep = { n: 0, state: 'up', min: 999, bad: new Set(), scores: [] };
function resetReps() { Object.assign(rep, { n: 0, state: 'up', min: 999, bad: new Set(), scores: [] }); $('reps').textContent = 0; $('score').textContent = '–'; setCue(t('cueIdle'), ''); }
$('reset').onclick = resetReps;
function setCue(s, k) { const c = $('cue'); c.textContent = s; c.className = 'cue ' + k; }
function step(a) {
  const pa = hub.angle(cur.primary) ?? a?.[cur.primary];
  if (pa == null) return;
  const [bmin, bmax] = cur.bottom;
  const live = [];
  for (const ch of cur.checks || []) {
    const v = hub.angle(ch.joint) ?? a?.[ch.joint]; if (v == null) continue;
    if ((ch.max != null && v > ch.max) || (ch.min != null && v < ch.min)) live.push(ch);
  }
  if (rep.state === 'up' && pa < cur.top - 15) { rep.state = 'down'; rep.min = pa; rep.bad = new Set(); }
  if (rep.state === 'down') {
    rep.min = Math.min(rep.min, pa);
    live.forEach(ch => rep.bad.add(ch));
    if (live.length) setCue(L(live[0].cue), 'bad');
    if (pa > cur.top - 5) {
      rep.state = 'up'; rep.n++;
      let s = 100;
      if (rep.min > bmax) s -= Math.min(50, (rep.min - bmax) * 2);
      if (rep.min < bmin) s -= Math.min(30, (bmin - rep.min) * 1.5);
      s -= rep.bad.size * 15; s = Math.max(0, Math.round(s));
      rep.scores.push(s);
      $('reps').textContent = rep.n;
      $('score').textContent = Math.round(rep.scores.reduce((x, y) => x + y, 0) / rep.scores.length);
      if (rep.min > bmax) setCue(L(cur.cueLow), 'bad');
      else if (rep.min < bmin) setCue(t('tooDeep'), 'bad');
      else if (rep.bad.size) setCue(L([...rep.bad][0].cue), 'bad');
      else setCue(t('good'), 'good');
    }
  }
  drawBars(a, pa);
}
function drawBars(a, pa) {
  const rows = [{ k: cur.primary, v: pa, lo: cur.bottom[0], hi: cur.bottom[1] }].concat((cur.checks || []).map(c => ({ k: c.joint, v: hub.angle(c.joint) ?? a?.[c.joint], lo: c.min ?? 0, hi: c.max ?? 180 })));
  $('angles').innerHTML = rows.filter(r => r.v != null).map(r => `<div class="bar"><span>${esc(T[lang].j[r.k] || r.k)}</span><div class="track"><i style="left:${r.lo / 1.8}%;width:${(r.hi - r.lo) / 1.8}%"></i><em style="left:calc(${Math.min(180, r.v) / 1.8}% - 2px)"></em></div><b>${Math.round(r.v)}°</b></div>`).join('');
}

/* ---------- video loop ---------- */
const vid = $('cam'), cv = $('ov'), ctx = cv.getContext('2d');
const du = new DrawingUtils(ctx);
let src = null, stream = null, calib = null;
function loop() {
  const v = calib ? calib.v : vid;
  if (pose && v.readyState >= 2 && !v.paused) {
    let ts = performance.now(); if (ts <= lastTs) ts = lastTs + 1; lastTs = ts;
    const r = pose.detectForVideo(v, ts);
    const lm = r.landmarks?.[0];
    if (calib) { if (lm) { const a = angles(lm, v.videoWidth, v.videoHeight); if (a.vis > .5) calib.vals.push(a[cur.primary]); } }
    else {
      cv.width = v.videoWidth; cv.height = v.videoHeight; ctx.clearRect(0, 0, cv.width, cv.height);
      if (lm) {
        du.drawConnectors(lm, PoseLandmarker.POSE_CONNECTIONS, { color: '#ffffff', lineWidth: 4 });
        du.drawLandmarks(lm, { color: '#e0115f', radius: 4 });
        const a = angles(lm, v.videoWidth, v.videoHeight);
        if (a.vis < .4) setCue(t('noBody'), 'bad'); else step(a);
      } else if (hub.angle(cur.primary) != null) step(null);
    }
  } else if (!src && hub.angle(cur.primary) != null) step(null);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

$('camBtn').onclick = async () => {
  if (stream) { stream.getTracks().forEach(x => x.stop()); stream = null; vid.srcObject = null; src = null; $('camBtn').textContent = t('cam'); $('camHint').hidden = false; return; }
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
    vid.removeAttribute('src'); vid.srcObject = stream; await vid.play(); src = 'cam';
    $('camBtn').textContent = t('camOff'); $('camHint').hidden = true; resetReps();
  } catch { setCue(t('camFail'), 'bad'); }
};
$('pracFile').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  if (stream) $('camBtn').click();
  vid.srcObject = null; vid.src = URL.createObjectURL(f); vid.controls = true; vid.loop = false; vid.play(); src = 'file';
  $('camHint').hidden = true; resetReps();
};

/* ---------- demo side ---------- */
let demoUrl = null;
function ytId(u) { const m = String(u || '').match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/); return m ? m[1] : null; }
function renderDemo() {
  const box = $('demoBox'), id = ytId(cur.yt);
  if (demoUrl) box.innerHTML = `<video id="demo" src="${demoUrl}" controls playsinline></video>`;
  else if (id) box.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${id}" allow="encrypted-media; picture-in-picture" allowfullscreen title="demo"></iframe>`;
  else box.innerHTML = `<div class="hint">${esc(t('noDemo'))}</div>`;
  const a = $('ytLink');
  if (id) { a.href = 'https://www.youtube.com/watch?v=' + id; a.textContent = t('ytOpen'); }
  else { a.href = 'https://www.youtube.com/results?search_query=' + encodeURIComponent(cur.search || L(cur.name)); a.textContent = t('ytFind'); }
}
$('demoFile').onchange = e => { const f = e.target.files[0]; if (!f) return; demoUrl = URL.createObjectURL(f); renderDemo(); };
$('calib').onclick = () => {
  const d = $('demo'); if (!d) return setCue(t('calibNeed'), 'bad');
  setCue(t('calibRun'), ''); d.currentTime = 0; d.muted = true; d.play(); calib = { v: d, vals: [] };
  d.onended = () => {
    const vals = calib.vals.sort((x, y) => x - y); calib = null; d.onended = null;
    if (vals.length < 10) return setCue(t('noBody'), 'bad');
    const low = vals[Math.floor(vals.length * .05)], high = vals[Math.floor(vals.length * .95)];
    const lo = Math.max(0, Math.round(low - 10)), hi = Math.round(low + 12);
    $('fMin').value = lo; $('fMax').value = hi; $('fJoint').value = cur.primary;
    if (custom.includes(cur)) { cur.bottom = [lo, hi]; cur.top = Math.round(Math.min(170, high - 5)); store.set('custom', custom); }
    setCue(t('calibDone') + lo + '–' + hi + '°', 'good');
  };
};

/* ---------- library + coach form ---------- */
function renderLib() {
  $('lib').innerHTML = all().map(e => `<li><button data-id="${esc(e.id)}" aria-pressed="${e.id === cur.id}"><span>${esc(L(e.name))}<br><span class="tag">${esc(L(e.tags || ''))}</span></span>${custom.includes(e) ? `<span class="tag" data-del="${esc(e.id)}">${esc(t('del'))}</span>` : ''}</button></li>`).join('');
  $('exTitle').textContent = L(cur.name);
}
$('lib').onclick = e => {
  const del = e.target.closest('[data-del]');
  if (del) { custom = custom.filter(x => x.id !== del.dataset.del); store.set('custom', custom); if (!all().includes(cur)) cur = BUILTIN[0]; renderAll(); return; }
  const b = e.target.closest('button'); if (!b) return;
  cur = all().find(x => x.id === b.dataset.id); store.set('cur', cur.id); demoUrl = null; resetReps(); renderAll();
};
$('add').onsubmit = e => {
  e.preventDefault();
  const name = $('fName').value.trim(); if (!name) return;
  const lo = +$('fMin').value, hi = +$('fMax').value;
  const ex = { id: 'c' + Date.now(), name, tags: lang === 'zh' ? '自訂動作' : 'Custom', yt: $('fYt').value.trim(), primary: $('fJoint').value, bottom: [Math.min(lo, hi), Math.max(lo, hi)], top: 160, checks: [], cueLow: $('fCue').value.trim() || '…' };
  custom.push(ex); store.set('custom', custom); cur = ex; store.set('cur', ex.id); $('add').reset(); setCue(t('saved'), 'good'); renderAll();
};

/* ---------- log ---------- */
let log = store.get('log', []);
function renderLog() { $('log').innerHTML = log.slice(-8).reverse().map(r => `<tr><td>${esc(r.when)}</td><td>${esc(r.ex)}</td><td>${esc(r.reps)}</td><td>${esc(r.score)}</td></tr>`).join(''); }
$('saveSet').onclick = () => {
  if (!rep.n) return;
  const d = new Date(), p = n => String(n).padStart(2, '0');
  log.push({ when: `${d.getMonth() + 1}/${d.getDate()} ${p(d.getHours())}:${p(d.getMinutes())}`, ex: L(cur.name), reps: rep.n, score: $('score').textContent });
  store.set('log', log); renderLog(); resetReps();
};

/* ---------- i18n ---------- */
function renderAll() {
  document.documentElement.lang = lang === 'zh' ? 'zh-Hant' : 'en';
  document.querySelectorAll('[data-t]').forEach(n => n.textContent = t(n.dataset.t));
  $('camBtn').textContent = stream ? t('camOff') : t('cam');
  $('sim').textContent = simT ? t('simOff') : t('sim');
  $('lang').textContent = lang === 'zh' ? 'EN' : '中文';
  $('fJoint').innerHTML = ['knee', 'hip', 'elbow', 'shoulder'].map(k => `<option value="${k}">${esc(T[lang].j[k])}</option>`).join('');
  if (!pose) $('status').textContent = t('loading');
  renderLib(); renderDemo(); renderLog();
}
$('lang').onclick = () => { lang = lang === 'zh' ? 'en' : 'zh'; store.set('lang', lang); renderAll(); };
renderAll();
