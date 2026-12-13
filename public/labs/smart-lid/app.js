/* ============================================================
   Smart Lid — Apple 风格极简交互逻辑
   原则：无锁屏门槛 · 一瞥即得 · 防误触按需触发 · 环境态自动接管
   ============================================================ */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const RING_C = 2 * Math.PI * 80;  // 主圆环（r=80，stroke 16）≈ 502.655
  const LOCK_C = RING_C;            // 解锁圆环与主圆环同径（r=80）
  const LOW_BATTERY = 20;           // 低于此电量：连接点 / 充电边缘进度转红
  const CHARGE_SWEEP_MS = 1300;     // 插电后边缘渐变跑到当前电量的时长
  const GLANCE_WATER_NECK_TOP = 5.2;   // 水温页水量图标：瓶口全满水位（SVG 用户坐标）
  const GLANCE_WATER_BOTTOM = 28.8;    // 空瓶水位（落在瓶身裁剪区之下）
  const BOTTLE_STEP_ML = 20;        // 瓶内水量显示刻度：20ml

  /* ---------------------- DOM 引用 ---------------------- */
  const stage = $("#stage");
  const modeBtns = $$("#modePill button");
  const focusMount = $("#focusMount");
  const podMount = $("#podMount");
  const oledFrame = $("#oledFrame");
  const pivot3d = $("#pivot3d");
  const cylAssembly = $("#cylAssembly");
  const moduleShadow = $("#moduleShadow");
  const lidTouchStrip = $("#lidTouchStrip");
  const rotSlider = $("#rotSlider");
  const rotOut = $("#rotOut");
  const rotReset = $("#rotReset");

  const oled = $("#oled");
  const pager = $("#pager");
  const views = $$("#pager .view");
  const statusBar = $("#statusBar");
  const pageDots = $("#pageDots");
  const dots = $$("#pageDots i");
  const ambientAura = $("#ambientAura");
  const hudFlash = $("#hudFlash");
  const hudIcon = $("#hudIcon");
  const hudText = $("#hudText");

  // 入户页
  const petStage = $("#petStage");
  const petSprite = $(".pet", petStage);
  const botEyeL = $("#botEyeL");
  const botEyeR = $("#botEyeR");
  const botEyeMatL = $("#botEyeMatL");
  const botEyeMatR = $("#botEyeMatR");
  const homeTemp = $("#homeTemp");
  const homeTempBlock = $("#homeTempBlock");

  // 极细无显示电容触摸条（唯一交互入口：点击 / 连点 / 长按 / 左右滑）
  const tsTrack = $("#tsTrack");

  // 水温页
  const tempValue = $("#tempValue");
  const thermalKnob = $("#thermalKnob");
  const glanceNum = $("#glanceNum");
  const glanceFill = $("#glanceFill");
  const homeWaterFill = $("#homeWaterFill");
  const glanceWater = $("#glanceWater");

  // 饮水页
  const hydroRingBox = $("#hydroRingBox");
  const hydroCircle = $("#hydroCircle");
  const hydroLiters = $("#hydroLiters");
  const hydroPct = $("#hydroPct");
  const hydroBars = $$("#hydroBars i");

  // UV 页
  const uvStage = $("#uvStage");
  const uvCircle = $("#uvCircle");
  const uvSec = $("#uvSec");
  const uvStatus = $("#uvStatus");
  const uvPillBtn = $("#uvPillBtn");
  const uvPillFill = $("#uvPillFill");

  // 状态栏
  const sbLinkDot = $("#sbLinkDot");

  // 覆盖层
  const ovHot = $("#ovHot");
  const hotTemp = $("#hotTemp");
  const ovCharge = $("#ovCharge");
  const chargePct = $("#chargePct");
  const chargeEdgeFill = $("#chargeEdgeFill");
  const chargeEdgePath = $("#chargeEdgePath");
  const chargeEdgeTip = $("#chargeEdgeTip");
  const ovRemind = $("#ovRemind");
  const remindScene = $("#remindScene");
  const ovSleep = $("#ovSleep");
  const ovLock = $("#ovLock");
  const lockCircle = $("#lockCircle");

  // 右侧模拟器
  const tempSlider = $("#tempSlider");
  const simTempVal = $("#simTempVal");
  const tempPresets = $$(".preset-row button");
  const pageSegBtns = $$("#pageSeg button");
  const btnSip = $("#btnSip");
  const btnRemind = $("#btnRemind");
  const btnCharge = $("#btnCharge");
  const btnSleep = $("#btnSleep");
  const btnReset = $("#btnReset");
  const btnLowBat = $("#btnLowBat");
  const btnPower = $("#btnPower");
  const remindSegBtns = $$("#remindSeg button");

  /* ---------------------- 应用状态 ---------------------- */
  const S = {
    page: 0,           // 0:水温 1:饮水 2:UV
    temp: 45,          // °C
    hotDismissed: false,
    drankMl: 1250,
    goalMl: 2000,
    bottleDrankMl: 250,   // 瓶内已饮（水温页底部水量条：500ml 瓶，剩 250ml）
    bottleTotalMl: 500,   // 瓶装水总容量
    lastSipMin: 12,
    battery: 84,

    // UV 状态
    uvRunning: false,
    uvDone: false,
    uvLeft: 60,
    uvTimer: null,

    // 视图与 3D 旋转
    mode: "focus",     // focus | lid3d
    rotY: 0,

    // 环境覆盖态（优先级：sleep > lock > charge > unpowered > remind > hot）
    sleeping: false,
    locked: false,
    unlockStep: 0,     // 0: 需长按 1s  1: 已验证，需右滑解锁
    charging: false,
    unpowered: false,
    reminding: false,
    remindAnim: "suction", // suction | fill | drip | pulse
  };

  /* ---------------------- 全屏居中大图标瞬时反馈 HUD ---------------------- */
  const HUD_ICONS = {
    drop: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6C12 2.6 5.5 10.1 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 10.1 12 2.6 12 2.6z"/></svg>`,
    uv: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></svg>`,
    // 设计稿 3:1496「反馈-UV关闭」：太阳 + 斜杠，紫色
    uvOff: `<svg viewBox="0 0 32 32" fill="none"><g fill="currentColor"><path d="M16 24.534c.736 0 1.333.597 1.333 1.333v3.2a1.333 1.333 0 0 1-2.666 0v-3.2c0-.736.597-1.333 1.333-1.333Z"/><path d="M4.39 4.39a1.333 1.333 0 0 1 1.886 0l21.333 21.334a1.334 1.334 0 0 1-1.885 1.885L4.39 6.276a1.333 1.333 0 0 1 0-1.885Z"/><path d="M8.124 21.99a1.333 1.333 0 0 1 1.885 1.886l-2.265 2.267a1.333 1.333 0 1 1-1.886-1.885l2.266-2.267Z"/><path d="M12.328 16.664a4 4 0 0 0 3.007 3.007l2.468 2.468a6.4 6.4 0 0 1-7.944-7.944l2.469 2.469Z"/><path d="M16 9.6a6.4 6.4 0 0 1 6.139 8.203l-2.468-2.468A4 4 0 0 0 16.664 12.328l-2.469-2.469A6.4 6.4 0 0 1 16 9.6Z"/><path d="M6.134 14.667a1.333 1.333 0 0 1 0 2.666h-3.2a1.334 1.334 0 0 1 0-2.666h3.2Z"/><path d="M29.066 14.667a1.333 1.333 0 0 1 0 2.666h-3.2a1.334 1.334 0 0 1 0-2.666h3.2Z"/><path d="M24.258 5.858a1.333 1.333 0 1 1 1.885 1.885l-2.267 2.266a1.333 1.333 0 1 1-1.885-1.885l2.267-2.266Z"/><path d="M16 1.6c.736 0 1.333.597 1.333 1.334v3.2a1.333 1.333 0 0 1-2.666 0v-3.2c0-.736.597-1.334 1.333-1.334Z"/></g></svg>`,
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 13l4.5 4.5L19.5 7"/></svg>`,
    bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    bellOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M3 3l18 18"/></svg>`,
  };

  let hudTimer = null;
  function showHud(iconKey, text, tone = "default", duration = 900) {
    hudIcon.innerHTML = HUD_ICONS[iconKey] || "";
    hudText.textContent = text;
    hudFlash.dataset.tone = tone;
    hudFlash.classList.add("show");
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => hudFlash.classList.remove("show"), duration);
  }

  /* ---------------------- 入户页：宠物情绪 + 水温 ---------------------- */
  let petTimer = null;
  const MOOD_LABEL = { happy: "好奇", cold: "发抖", hot: "冒汗", sleepy: "困倦" };

  function updateHome() {
    const low = S.battery < LOW_BATTERY;
    let mood = "happy";

    if (low) mood = "sleepy";
    else if (S.temp >= 75) mood = "hot";
    else if (S.temp <= 15) mood = "cold";

    petStage.dataset.mood = mood;
    petSprite.setAttribute("aria-label", `饮水小机器人，${MOOD_LABEL[mood]}`);
    homeTemp.textContent = String(S.temp);
    homeTempBlock.setAttribute("aria-label", `水温 ${S.temp} 摄氏度`);
  }

  function petHome() {
    petStage.classList.remove("petted");
    void petStage.offsetWidth;
    petStage.classList.add("petted");
    clearTimeout(petTimer);
    petTimer = setTimeout(() => petStage.classList.remove("petted"), 1400);
    gazeAt(1, 1600); // 点一下：看向正面 + wink
  }

  /* ---------------------- 宠物视线：Grok Bot 球面眼模型 ---------------------- */
  // 参考 jeremy-prt/bloub 对 Grok Bot 头像的逐帧测量（MIT）：
  // 眼睛在球面上，各自取所在点的切平面做正交投影；
  // 于是视线变化时，两眼的屏幕间距、各自宽度/高度、倾斜角都会自然变化。
  const EYE_SPLIT = 15.46; // 两眼球心与视轴夹角（度，实测）
  const EYE_W = 0.186;     // 眼宽 / 球半径
  const EYE_H = 0.412;     // 眼高 / 球半径
  const BOT_R = 72;        // 屏幕上的球半径
  const BOT_C = 80;        // 球心（viewBox）
  const D2R = Math.PI / 180;

  // 屏幕坐标系：x 右、y 下、z 朝观众；与 bloub face.ts 一致
  function spin(u, v, angle) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    return [
      [u[0] * c + v[0] * s, u[1] * c + v[1] * s, u[2] * c + v[2] * s],
      [v[0] * c - u[0] * s, v[1] * c - u[1] * s, v[2] * c - u[2] * s],
    ];
  }

  function eyePoses(gaze) {
    let f = [0, 0, 1];
    let right = [1, 0, 0];
    let down = [0, 1, 0];

    [f, right] = spin(f, right, gaze.yaw * D2R);
    [down, f] = spin(down, f, gaze.pitch * D2R);
    [right, down] = spin(right, down, gaze.roll * D2R);

    const build = (side) => {
      const [ef, er] = spin(f, right, EYE_SPLIT * side * D2R);
      return {
        x: ef[0] * BOT_R,
        y: ef[1] * BOT_R,
        a: er[0],
        b: er[1],
        c: down[0],
        d: down[1],
        depth: ef[2],
      };
    };
    return [build(-1), build(1)];
  }

  // 基准：由 Figma 入户页双眼位置/间距反解出的头部朝向
  // （左视 + 微仰 + 右眼略低；远眼会自动变窄，间距会自动收紧）
  const BASE_GAZE = { yaw: -19.5, pitch: 14, roll: 18.5, wx: 1 };

  const GAZE_POSES = [
    { yaw: -19.5, pitch: 14, roll: 18.5, wx: 1, hold: 2200, weight: 2 },    // Figma 左前
    { yaw: 0, pitch: 0, roll: 0, wx: 1.08, hold: 2800, weight: 3 },         // 正前：眼型竖直且略宽
    { yaw: -9, pitch: 7, roll: 9, wx: 1.04, hold: 2200, weight: 1 },        // 前偏左
    { yaw: -42, pitch: 10, roll: 22, wx: 1, hold: 2000, weight: 1 },        // 更左
    { yaw: 10, pitch: 6, roll: -3, wx: 1.04, hold: 2100, weight: 1 },       // 前偏右
    { yaw: 28, pitch: 6, roll: -8, wx: 1, hold: 2400, weight: 2 },          // 右
    { yaw: 42, pitch: 12, roll: -14, wx: 1, hold: 2000, weight: 1 },        // 更右
    { yaw: 4, pitch: 32, roll: 0, wx: 1, hold: 2300, weight: 1 },           // 上
    { yaw: -6, pitch: -18, roll: 0, wx: 1, hold: 2200, weight: 1 },         // 下
  ];

  let gazeCurrent = { ...BASE_GAZE };
  let gazeFrom = { ...BASE_GAZE };
  let gazeTo = { ...BASE_GAZE };
  let gazeStart = 0;
  let gazeDuration = 900;
  let gazeRAF = 0;
  let gazeTimer = null;
  let gazeIndex = 0;
  let firstGaze = true;

  function renderEyes(gaze) {
    const [left, right] = eyePoses(gaze);
    const pairs = [
      [left, botEyeL, botEyeMatL],
      [right, botEyeR, botEyeMatR],
    ];
    pairs.forEach(([p, unit, matrix]) => {
      // 越靠近球体边缘/越背离观众的眼，除了变窄，也按深度稍微变短
      const depthNorm = Math.min(1, p.depth / Math.cos(EYE_SPLIT * D2R));
      const hScale = 0.82 + 0.18 * depthNorm;
      unit.setAttribute(
        "transform",
        `translate(${(BOT_C + p.x).toFixed(3)} ${(BOT_C + p.y).toFixed(3)})`
      );
      matrix.setAttribute(
        "transform",
        `matrix(${(p.a * gaze.wx).toFixed(4)} ${(p.b * gaze.wx).toFixed(4)} ${(p.c * hScale).toFixed(4)} ${(p.d * hScale).toFixed(4)} 0 0)`
      );
      unit.style.opacity = p.depth > 0.02 ? "1" : "0";
    });
  }

  function animateGazeTo(target, duration = 900) {
    gazeFrom = { ...gazeCurrent };
    gazeTo = { ...target };
    gazeStart = performance.now();
    gazeDuration = Math.max(1, duration);
    cancelAnimationFrame(gazeRAF);

    const step = (now) => {
      const t = Math.min(1, (now - gazeStart) / gazeDuration);
      const e = 1 - Math.pow(1 - t, 3); // 指数缓出，无回弹
      gazeCurrent = {
        yaw: gazeFrom.yaw + (gazeTo.yaw - gazeFrom.yaw) * e,
        pitch: gazeFrom.pitch + (gazeTo.pitch - gazeFrom.pitch) * e,
        roll: gazeFrom.roll + (gazeTo.roll - gazeFrom.roll) * e,
        wx: gazeFrom.wx + (gazeTo.wx - gazeFrom.wx) * e,
      };
      renderEyes(gazeCurrent);
      if (t < 1) gazeRAF = requestAnimationFrame(step);
    };
    gazeRAF = requestAnimationFrame(step);
  }

  function setGazePose(index, duration = 900) {
    gazeIndex = index;
    animateGazeTo(GAZE_POSES[index], duration);
    if (index === 1 && Math.random() < 0.35) scheduleWink(900 + Math.random() * 700); // 正面偶尔 wink
  }

  function scheduleGaze(ms) {
    clearTimeout(gazeTimer);
    gazeTimer = setTimeout(nextGaze, ms);
  }

  function nextGaze() {
    if (document.hidden) {
      scheduleGaze(1200);
      return;
    }
    if (firstGaze) {
      firstGaze = false;
      setGazePose(1); // 先看一眼前方
      scheduleGaze(GAZE_POSES[1].hold);
      return;
    }

    let total = 0;
    GAZE_POSES.forEach((p) => (total += p.weight));
    let r = Math.random() * total;
    let idx = 0;
    for (; idx < GAZE_POSES.length; idx++) {
      r -= GAZE_POSES[idx].weight;
      if (r <= 0) break;
    }
    if (idx >= GAZE_POSES.length) idx = 0;
    if (idx === gazeIndex) idx = (idx + 1) % GAZE_POSES.length;

    setGazePose(idx);
    scheduleGaze(GAZE_POSES[idx].hold + (Math.random() * 400 - 200));
  }

  function gazeAt(index, hold) {
    setGazePose(index, 900);
    scheduleGaze(hold);
  }

  function startGaze() {
    firstGaze = true;
    gazeCurrent = { ...BASE_GAZE };
    gazeIndex = 0;
    renderEyes(gazeCurrent);
    scheduleGaze(1800);
    scheduleBlink(4000 + Math.random() * 3000);
  }

  /* 眨眼：任意视线方向都会眨；比 bloub 的 1.9–4.6s 更克制，改成 5–9s */
  let blinkTimer = null;
  let blinkClearTimer = null;
  function scheduleBlink(delay) {
    clearTimeout(blinkTimer);
    blinkTimer = setTimeout(doBlink, delay);
  }
  function blinkOnce() {
    if (petStage.dataset.mood === "sleepy") return;
    if (
      petStage.classList.contains("petted") ||
      petStage.classList.contains("wink-l") ||
      petStage.classList.contains("wink-r")
    ) {
      return; // wink 时不要眨眼盖掉睁着的那只眼
    }
    petStage.classList.remove("blinking");
    void petStage.offsetWidth;
    petStage.classList.add("blinking");
    clearTimeout(blinkClearTimer);
    blinkClearTimer = setTimeout(() => petStage.classList.remove("blinking"), 210);
  }
  function doBlink() {
    if (petStage.dataset.mood === "sleepy") {
      scheduleBlink(4000 + Math.random() * 3000);
      return;
    }
    blinkOnce();
    if (Math.random() < 0.1) setTimeout(blinkOnce, 260); // 偶发双眨
    scheduleBlink(5000 + Math.random() * 4000);
  }

  /* 正面 wink：只在看正前方时，一只眼闭上、另一只保持睁开 */
  let winkTimer = null;
  function scheduleWink(delay) {
    clearTimeout(winkTimer);
    winkTimer = setTimeout(doWink, delay);
  }
  function doWink() {
    if (petStage.dataset.mood === "sleepy" || petStage.classList.contains("petted")) return;
    if (petStage.classList.contains("blinking")) {
      scheduleWink(260);
      return;
    }
    const front =
      Math.abs(gazeCurrent.yaw) < 8 &&
      Math.abs(gazeCurrent.pitch) < 8 &&
      Math.abs(gazeCurrent.roll) < 8;
    if (!front) return;

    const right = Math.random() < 0.7;
    petStage.classList.add(right ? "wink-r" : "wink-l");
    clearTimeout(winkTimer);
    winkTimer = setTimeout(() => petStage.classList.remove("wink-r", "wink-l"), 420);
  }
  /* ---------------------- 30 秒无操作自动息屏 & 锁屏超时 ---------------------- */
  const AUTO_SLEEP_MS = 30000;
  const LOCK_IDLE_MS = 10000;
  let idleTimer = null;

  function enterSleep() {
    clearTimeout(idleTimer);
    S.sleeping = true;
    S.locked = true;
    S.unlockStep = 0;
    resetLockVisual();
    renderOverlays();
  }

  function resetLockVisual() {
    ovLock.classList.remove("ready", "holding");
    ovLock.style.setProperty("--p", "0");
    lockCircle.style.strokeDashoffset = LOCK_C.toFixed(2);
  }

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    if (S.sleeping || S.charging || S.uvRunning) return;
    const delay = S.locked ? LOCK_IDLE_MS : AUTO_SLEEP_MS;
    idleTimer = setTimeout(() => {
      if (!S.sleeping && !S.charging && !S.uvRunning) {
        enterSleep();
      }
    }, delay);
  }

  /* ---------------------- 页面切换 ---------------------- */
  function setPage(index) {
    S.page = Math.max(0, Math.min(3, index));
    pager.style.setProperty("--page", S.page);
    views.forEach((v, i) => v.classList.toggle("active", i === S.page));
    dots.forEach((d, i) => d.classList.toggle("on", i === S.page));
    pageSegBtns.forEach((b, i) => b.classList.toggle("on", i === S.page));
    updateAmbient();
    resetIdleTimer();
  }

  /* ---------------------- 水温渲染 ---------------------- */
  function getThermalInfo(t) {
    if (t <= 15) return { zone: "cold", label: "COLD", aura: "rgba(90, 200, 250, .14)" };
    if (t <= 55) return { zone: "warm", label: "IDEAL", aura: "rgba(90, 200, 250, .09)" };
    if (t < 75)  return { zone: "hot",  label: "WARM", aura: "rgba(255, 159, 10, .13)" };
    return { zone: "danger", label: "HOT", aura: "rgba(255, 69, 58, .18)" };
  }

  function setTemp(t) {
    const prev = S.temp;
    S.temp = Math.max(4, Math.min(96, Math.round(t)));
    if (S.temp < 75) S.hotDismissed = false;
    else if (prev < 75 && S.temp >= 75) S.hotDismissed = false;

    const info = getThermalInfo(S.temp);
    oled.dataset.thermal = info.zone;
    tempValue.textContent = String(S.temp);
    thermalKnob.style.left = `${knobPct(S.temp).toFixed(1)}%`;
    hotTemp.innerHTML = `<span class="hot-num">${S.temp}</span>
      <span class="hot-unit"><span class="deg">℃</span>
      <svg class="drop" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <path d="M12 2.6C12 2.6 5.5 10.1 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 10.1 12 2.6 12 2.6z"/>
      </svg></span>`;

    tempSlider.value = S.temp;
    simTempVal.textContent = `${S.temp}°C`;
    tempPresets.forEach((b) => b.classList.toggle("on", Number(b.dataset.temp) === S.temp));

    renderOverlays();
    updateAmbient();
    updateHome();
    resetIdleTimer();
  }

  // 温度条与水温数字用同一把尺子：4℃ 在条最左、96℃ 在最右，线性落位。
  // 两端各留 6%（旋钮半径 12px / 条宽 200px），指针不会越出条外：
  // 45℃ → 45.2%，8℃ → 9.8%，66℃ → 65.3%，88℃ → 86.3%
  const TEMP_MIN = 4;
  const TEMP_MAX = 96;
  const KNOB_INSET = 6;
  function knobPct(t) {
    const clamped = Math.max(TEMP_MIN, Math.min(TEMP_MAX, t));
    const ratio = (clamped - TEMP_MIN) / (TEMP_MAX - TEMP_MIN);
    return KNOB_INSET + ratio * (100 - KNOB_INSET * 2);
  }

  // 瓶内水位（SVG 用户坐标）：0 → 瓶底，1 → 瓶口全满
  // 按整瓶可显示高度线性映射，240ml / 500ml 约在视觉半高
  function bottleWaterY(level) {
    return GLANCE_WATER_NECK_TOP + (1 - level) * (GLANCE_WATER_BOTTOM - GLANCE_WATER_NECK_TOP);
  }

  /* ---------------------- 饮水进度渲染 ---------------------- */
  function renderHydration(animatePulse = false) {
    const ratio = Math.min(1, S.drankMl / S.goalMl);
    const pct = Math.round((S.drankMl / S.goalMl) * 100);
    const liters = (S.drankMl / 1000).toFixed(2);
    const goalL = (S.goalMl / 1000).toFixed(1);

    // 水温页水量卡：按 20ml 刻度向下取整，满瓶时即为 500ml
    const bottleLeftRaw = Math.max(0, S.bottleTotalMl - S.bottleDrankMl);
    const bottleLeftMl = Math.min(
      S.bottleTotalMl,
      Math.floor(bottleLeftRaw / BOTTLE_STEP_ML) * BOTTLE_STEP_ML
    );
    const bottleLevel = Math.min(1, Math.max(0, bottleLeftMl / S.bottleTotalMl));
    const waterY = bottleWaterY(bottleLevel);

    // 水位宽度：第二页水量卡和入户页进度条共用一个百分比，永远同步
    const levelPct = `${(bottleLevel * 100).toFixed(1)}%`;
    glanceNum.innerHTML = `${bottleLeftMl}<span>ml</span>`;
    glanceFill.style.width = levelPct;
    homeWaterFill.style.width = levelPct;
    if (glanceWater) glanceWater.style.transform = `translateY(${waterY.toFixed(2)}px)`;

    // 饮水页圆环
    hydroCircle.style.strokeDashoffset = (RING_C * (1 - ratio)).toFixed(2);
    hydroPct.innerHTML = `${pct}<span>%</span>`;
    hydroLiters.textContent = `${liters}L`;

    // 手环风格微柱状图：根据今日已喝次数点亮对应柱子（高度与设计稿一致）
    const sips = Math.max(1, Math.min(6, Math.round(S.drankMl / 250)));
    const heights = [60, 100, 63, 30, 83, 100];
    hydroBars.forEach((bar, idx) => {
      bar.classList.toggle("dim", idx >= sips);
      bar.style.setProperty("--h", `${heights[idx]}%`);
    });

    if (animatePulse) {
      hydroRingBox.classList.remove("pulse");
      void hydroRingBox.offsetWidth;
      hydroRingBox.classList.add("pulse");
      setTimeout(() => hydroRingBox.classList.remove("pulse"), 420);
    }
  }

  function logSip(amount = 250) {
    wake();
    S.reminding = false;
    const before = S.drankMl;
    S.drankMl += amount;
    S.bottleDrankMl = Math.min(S.bottleTotalMl, S.bottleDrankMl + amount);
    S.lastSipMin = 0;
    renderOverlays();
    renderHydration(true);

    if (before < S.goalMl && S.drankMl >= S.goalMl) {
      showHud("check", "100%", "green", 1600);
    } else {
      showHud("drop", `+${amount}`, "cyan", 1250);
    }
    resetIdleTimer();
  }

  /* ---------------------- UV 杀菌 ---------------------- */
  function renderUV() {
    uvStage.classList.toggle("running", S.uvRunning);
    uvStage.classList.toggle("done", S.uvDone);
    uvPillBtn.classList.toggle("running", S.uvRunning);
    uvPillBtn.classList.toggle("done", S.uvDone);
    uvSec.innerHTML = `${S.uvLeft}<span>s</span>`;

    if (S.uvRunning) {
      const progress = (60 - S.uvLeft) / 60;
      uvCircle.style.strokeDashoffset = (RING_C * (1 - progress)).toFixed(2);
      uvStatus.textContent = "UV 开启";
    } else if (S.uvDone) {
      uvCircle.style.strokeDashoffset = "0";
      uvStatus.textContent = "DONE";
    } else {
      uvCircle.style.strokeDashoffset = RING_C.toFixed(2);
      uvStatus.textContent = "UV 关闭";
    }
    updateAmbient();
  }

  function toggleUV() {
    if (S.uvRunning) {
      clearInterval(S.uvTimer);
      S.uvRunning = false;
      S.uvDone = false;
      S.uvLeft = 60;
      renderUV();
      showHud("uvOff", "UV 关闭", "violet", 1750);
      resetIdleTimer();
      return;
    }

    S.uvRunning = true;
    S.uvDone = false;
    S.uvLeft = 60;
    clearTimeout(idleTimer); // UV 杀菌进行中保持亮屏
    renderUV();
    showHud("uv", "UV 开启", "violet", 1500);

    clearInterval(S.uvTimer);
    S.uvTimer = setInterval(() => {
      S.uvLeft -= 1;
      if (S.uvLeft <= 0) {
        clearInterval(S.uvTimer);
        S.uvRunning = false;
        S.uvDone = true;
        S.uvLeft = 0;
        renderUV();
        showHud("check", "DONE", "green", 1800);
        resetIdleTimer();
      } else {
        renderUV();
      }
    }, 1000);
  }

  /* ---------------------- 充电边缘渐变：插电后跑到当前电量 ---------------------- */
  let chargeRAF = 0;
  let chargeStartTimer = null;
  let chargeSettleTimer = null;
  let chargeLevel = 0;   // 当前已经画到的进度 0..1
  let chargeTo = 0;

  // 边缘路径 pathLength=100：dashoffset 100 → 0 就是“从 12 点顺时针填满一圈”。
  // 端点小光点跟着路径走，最后停在当前电量处。
  function paintCharge(p) {
    p = Math.max(0, Math.min(1, p));
    chargeLevel = p;
    chargeEdgeFill.style.strokeDashoffset = (100 - p * 100).toFixed(2);

    if (p > 0.0001) {
      const len = chargeEdgePath.getTotalLength();
      const pt = chargeEdgePath.getPointAtLength(len * p);
      chargeEdgeTip.setAttribute("cx", pt.x.toFixed(2));
      chargeEdgeTip.setAttribute("cy", pt.y.toFixed(2));
      chargeEdgeTip.style.opacity = "1";
    } else {
      chargeEdgeTip.style.opacity = "0";
    }
  }

  function settleCharge() {
    ovCharge.classList.remove("settled");
    void ovCharge.offsetWidth;
    ovCharge.classList.add("settled");
    clearTimeout(chargeSettleTimer);
    chargeSettleTimer = setTimeout(() => ovCharge.classList.remove("settled"), 560);
  }

  function animateCharge(target, from, duration = CHARGE_SWEEP_MS) {
    cancelAnimationFrame(chargeRAF);
    chargeRAF = 0;
    clearTimeout(chargeSettleTimer);
    ovCharge.classList.remove("settled");

    const fromP = Math.max(0, Math.min(1, from));
    chargeTo = Math.max(0, Math.min(1, target));

    // 系统开启“减弱动态效果”时直接落到当前电量，不做长扫动画
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      paintCharge(chargeTo);
      settleCharge();
      return;
    }

    let start = 0;
    const step = (now) => {
      if (!start) start = now;
      const raw = Math.min(1, (now - start) / duration);
      const p = 1 - Math.pow(1 - raw, 1.45); // 与长按解锁同一条蓄能缓动
      paintCharge(fromP + (chargeTo - fromP) * p);
      if (raw < 1) {
        chargeRAF = requestAnimationFrame(step);
      } else {
        chargeRAF = 0;
        settleCharge();
      }
    };
    chargeRAF = requestAnimationFrame(step);
  }

  function startChargeSweep() {
    clearTimeout(chargeStartTimer);
    paintCharge(0);
    // 等覆盖层淡入一小拍再起跑，避免动画被开场黑场吃掉
    chargeStartTimer = setTimeout(() => animateCharge(S.battery / 100, 0), 110);
  }

  function stopChargeSweep() {
    clearTimeout(chargeStartTimer);
    cancelAnimationFrame(chargeRAF);
    chargeRAF = 0;
    clearTimeout(chargeSettleTimer);
    ovCharge.classList.remove("settled");
    paintCharge(0);
    chargeTo = 0;
  }

  /* ---------------------- 电量 & 覆盖态 ---------------------- */
  function renderBattery() {
    // 设计稿：平时顶部只留青色连接点，低电量时整点变红
    const low = S.battery < LOW_BATTERY;
    sbLinkDot.classList.toggle("low", low);
    sbLinkDot.title = low ? `Low battery · ${S.battery}%` : "Connected";
    chargePct.innerHTML = `${S.battery}<span>%</span>`;
    ovCharge.classList.toggle("low", low);

    const target = S.battery / 100;
    if (S.charging) {
      // 充电中电量变化（例如切到低电演示）时，从当前弧长接着跑到新电量
      if (Math.abs(chargeTo - target) > 0.0001) animateCharge(target, chargeLevel);
    } else {
      paintCharge(target); // 未展示时先把边缘停在当前电量，下次插电重新起跑
    }
    updateHome();
  }

  function activeOverlay() {
    if (S.sleeping) return "sleep";
    if (S.locked) return "lock";
    if (S.charging) return "charge";
    if (S.unpowered) return "unpowered";
    if (S.reminding) return "remind";
    if (S.temp >= 75 && !S.hotDismissed) return "hot";
    return null;
  }

  function renderRemindAnim() {
    remindScene.dataset.anim = S.remindAnim;
    remindSegBtns.forEach((btn) => {
      btn.classList.toggle("on", btn.dataset.anim === S.remindAnim);
    });
  }

  function replayRemindAnim() {
    const ra = remindScene.querySelector(`.ra-${S.remindAnim}`);
    if (!ra) return;
    ra.getAnimations({ subtree: true }).forEach((a) => {
      try { a.currentTime = 0; } catch (e) {}
    });
  }

  let prevOverlayId = null;

  function renderOverlays() {
    const ov = activeOverlay();
    if (ov === "remind" && prevOverlayId !== "remind") replayRemindAnim();
    prevOverlayId = ov;
    const wasCharge = ovCharge.classList.contains("show");
    ovSleep.classList.toggle("show", ov === "sleep");
    ovLock.classList.toggle("show", ov === "lock");
    ovCharge.classList.toggle("show", ov === "charge");
    ovCharge.classList.toggle("low", S.battery < LOW_BATTERY);
    ovPower.classList.toggle("show", ov === "unpowered");
    ovRemind.classList.toggle("show", ov === "remind");
    ovHot.classList.toggle("show", ov === "hot");

    // 每次插电（进入充电覆盖态）都把边缘从 0 跑到当前电量；退出时收起
    if (ov === "charge" && !wasCharge) startChargeSweep();
    else if (ov !== "charge" && wasCharge) stopChargeSweep();

    // 设计稿：锁屏/息屏不显示状态栏；其余覆盖态保留右上角连接点但不显示页码点
    statusBar.style.opacity = (ov === "sleep" || ov === "lock") ? "0" : "1";
    pageDots.style.opacity = ov !== null ? "0" : "1";

    btnCharge.classList.toggle("active", S.charging);
    btnPower.classList.toggle("active", S.unpowered);
    btnSleep.classList.toggle("active", S.sleeping || S.locked);
    btnRemind.classList.toggle("active", S.reminding);
    updateAmbient();
  }

  function updateAmbient() {
    const ov = activeOverlay();
    let color = getThermalInfo(S.temp).aura;
    if (ov === "sleep") color = "rgba(0, 0, 0, 0)";
    else if (ov === "lock") color = S.unlockStep === 1 ? "rgba(90, 200, 250, .14)" : "rgba(255, 255, 255, .04)";
    else if (ov === "charge") color = S.battery < LOW_BATTERY ? "rgba(255, 69, 58, .16)" : "rgba(48, 209, 88, .15)";
    else if (ov === "remind") color = "rgba(90, 200, 250, .18)";
    else if (ov === "hot") color = "rgba(255, 69, 58, .20)";
    else if (S.page === 2) color = "rgba(90, 200, 250, .14)";
    else if (S.page === 3) color = S.uvRunning ? "rgba(191, 90, 242, .20)" : "rgba(191, 90, 242, .10)";

    ambientAura.style.background = `radial-gradient(circle, ${color} 0%, rgba(0, 0, 0, 0) 68%)`;
  }

  function wake() {
    S.sleeping = false;
    S.locked = false;
    S.unpowered = false;
    S.unlockStep = 0;
    resetLockVisual();
    renderOverlays();
    resetIdleTimer();
  }

  function completeUnlock() {
    S.sleeping = false;
    S.locked = false;
    S.unlockStep = 0;
    resetLockVisual();
    setPage(0); // 每次解锁都回到入户页
    gazeAt(1, 1700); // 解锁后先看向正前方
    renderOverlays();
    resetIdleTimer();
  }

  /* ---------------------- 核心手势处理（轻触 / 滑动 / 长按） ---------------------- */
  function onTap() {
    const ov = activeOverlay();
    // 息屏或锁定时：点击不会直接解锁，只点亮锁定引导界面
    if (ov === "sleep") {
      S.sleeping = false;
      S.locked = true;
      S.unlockStep = 0;
      resetLockVisual();
      renderOverlays();
      resetIdleTimer();
      return;
    }
    if (ov === "lock") {
      resetIdleTimer();
      return;
    }
    if (ov === "charge") {
      S.charging = false;
      renderOverlays();
      resetIdleTimer();
      return;
    }
    if (ov === "unpowered") {
      S.unpowered = false;
      renderOverlays();
      resetIdleTimer();
      return;
    }
    if (ov === "remind") {
      logSip(250);
      return;
    }
    if (ov === "hot") {
      S.hotDismissed = true;
      renderOverlays();
      resetIdleTimer();
      return;
    }

    resetIdleTimer();
    // 常规页面轻触
    if (S.page === 0) {
      petHome(); // 入户页：轻拍宠物，冒爱心
    } else if (S.page === 1) {
      // 水温页直接看大数字即可，无需弹小提示条
    } else if (S.page === 2) {
      logSip(250);
    } else if (S.page === 3) {
      showHud("uv", S.uvRunning ? "长按关闭" : "长按启动", "violet", 1300);
    }
  }

  function onSwipe(dir) {
    // dir: +1 向左滑(下一页)，-1 向右滑(上一页 / 右滑解锁)
    const ov = activeOverlay();
    if (ov === "sleep") {
      S.sleeping = false;
      S.locked = true;
      S.unlockStep = 0;
      resetLockVisual();
      renderOverlays();
      resetIdleTimer();
      return;
    }
    if (ov === "lock") {
      // 第二步：长按 0.5s 通过后，向右滑动（dir === -1）完成解锁
      if (S.unlockStep === 1 && dir === -1) {
        completeUnlock();
      } else {
        resetIdleTimer();
      }
      return;
    }
    if (ov === "remind") {
      S.reminding = false;
      renderOverlays();
      resetIdleTimer();
      return;
    }
    if (ov === "hot") {
      S.hotDismissed = true;
      renderOverlays();
      setPage(S.page + dir);
      return;
    }
    if (ov === "charge") {
      S.charging = false;
      renderOverlays();
      resetIdleTimer();
      return;
    }
    if (ov === "unpowered") {
      S.unpowered = false;
      renderOverlays();
      resetIdleTimer();
      return;
    }
    setPage(S.page + dir);
  }

  function onDoubleTap() {
    const ov = activeOverlay();
    if (ov === "sleep" || ov === "lock") {
      S.sleeping = false;
      S.locked = true;
      renderOverlays();
      resetIdleTimer();
      return;
    }
    if (ov) {
      S.charging = false;
      S.unpowered = false;
      S.reminding = false;
      if (ov === "hot") S.hotDismissed = true;
      renderOverlays();
      setPage(0);
      return;
    }
    // 已在入户页则双击息屏上锁；其他页则一键回到入户页
    if (S.page === 0) {
      enterSleep();
    } else {
      setPage(0);
    }
  }

  function onTripleTap() {
    const ov = activeOverlay();
    if (ov === "sleep" || ov === "lock") return;
    enterSleep();
  }

  function onHoldComplete() {
    // 若在息屏或锁定态（第一步），长按 1s 完成 → 进入等待右滑态
    if (S.sleeping || S.locked) {
      S.sleeping = false;
      S.locked = true;
      S.unlockStep = 1;
      ovLock.classList.remove("holding");
      ovLock.style.setProperty("--p", "1");
      lockCircle.style.strokeDashoffset = "0";
      ovLock.classList.add("ready");
      renderOverlays();
      resetIdleTimer();
      return;
    }

    if (S.charging) S.charging = false;
    if (S.unpowered) S.unpowered = false;
    if (S.reminding) S.reminding = false;
    renderOverlays();

    if (S.page !== 3) {
      setPage(3);
    }
    toggleUV();
  }

  /* ---------------------- 无显示极细触摸条手势（单击 / 连点 / 长按 / 左右滑） ---------------------- */
  const LOCK_HOLD_MS = 1000; // 两步解锁第一步：长按 1s（watchOS 水中锁定蓄能）
  const UV_HOLD_MS = 1000;   // UV 杀菌长按 1s
  const MULTI_TAP_MS = 230;
  const TAP_MAX_MS = 300;    // 超过这个按压时长就视为“长按未完成”，松手只留在当前页
  let holdRAF = null;
  let holdStart = 0;
  let holdDone = false;
  let holdMode = null; // "lock" | "uv"
  let tapCount = 0;
  let tapTimer = null;

  function registerTap() {
    // 息屏/锁定时不等待连点延迟，立即响应点亮锁定界面
    if (S.sleeping || S.locked) {
      onTap();
      return;
    }
    tapCount += 1;
    clearTimeout(tapTimer);
    if (tapCount >= 3) {
      tapCount = 0;
      onTripleTap();
      return;
    }
    tapTimer = setTimeout(() => {
      const c = tapCount;
      tapCount = 0;
      if (c === 1) onTap();
      else if (c === 2) onDoubleTap();
    }, MULTI_TAP_MS);
  }

  function startHold() {
    // 若已经处于等待右滑态，不再启动长按蓄力
    if (S.locked && S.unlockStep === 1) return;
    // 任何上一次没清干净的蓄力循环，先取消，避免旧计时提前触发
    if (holdRAF) {
      cancelAnimationFrame(holdRAF);
      holdRAF = null;
    }

    holdStart = performance.now();
    holdDone = false;

    if (S.sleeping || S.locked) {
      holdMode = "lock";
      // 按住瞬间点亮锁屏，实时展示 1s 蓄能圆环
      if (S.sleeping) {
        S.sleeping = false;
        S.locked = true;
        S.unlockStep = 0;
        resetLockVisual();
        renderOverlays();
      }
      ovLock.classList.add("holding");
    } else {
      holdMode = "uv";
      uvStage.classList.add("holding");
    }

    const duration = holdMode === "lock" ? LOCK_HOLD_MS : UV_HOLD_MS;

    function step(now) {
      const raw = Math.min(1, (now - holdStart) / duration);
      // 柔和缓动蓄能曲线，前慢后稳，更有 watchOS 的克制阻尼感
      const p = 1 - Math.pow(1 - raw, 1.45);

      if (holdMode === "lock") {
        ovLock.style.setProperty("--p", p.toFixed(4));
        lockCircle.style.strokeDashoffset = (LOCK_C * (1 - p)).toFixed(2);
      } else if (S.page === 3 && activeOverlay() === null) {
        uvPillFill.style.width = `${(p * 100).toFixed(1)}%`;
        if (!S.uvRunning) {
          uvCircle.style.strokeDashoffset = (RING_C * (1 - p)).toFixed(2);
        }
      }

      if (raw >= 1) {
        holdDone = true;
        stopHold(false);
        onHoldComplete();
        return;
      }
      holdRAF = requestAnimationFrame(step);
    }
    holdRAF = requestAnimationFrame(step);
  }

  function stopHold(restoreVisual = true) {
    cancelAnimationFrame(holdRAF);
    holdRAF = null;
    ovLock.classList.remove("holding");
    uvStage.classList.remove("holding");
    uvPillFill.style.width = "0%";
    if (restoreVisual) {
      if (holdMode === "lock" && S.unlockStep === 0) {
        ovLock.style.setProperty("--p", "0");
        lockCircle.style.strokeDashoffset = LOCK_C.toFixed(2);
      } else if (S.page === 3 && !S.uvRunning) {
        renderUV();
      }
    }
    holdMode = null;
  }

  function bindTouchGroove(trackEl) {
    let down = false;
    let activeId = null;
    let pressStart = 0;
    let startX = 0;
    let dx = 0;
    let swiped = false;

    trackEl.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      if (down || !e.isPrimary) return; // 手还没松，或第二根手指：不重开一次蓄力
      e.stopPropagation();
      down = true;
      activeId = e.pointerId;
      pressStart = performance.now();
      startX = e.clientX;
      dx = 0;
      swiped = false;
      holdDone = false;
      trackEl.setPointerCapture(e.pointerId);
      startHold();
    });

    trackEl.addEventListener("pointermove", (e) => {
      if (!down || (activeId !== null && e.pointerId !== activeId)) return;
      // 支持“长按满 0.5s 后不松手直接右滑解锁”的丝滑连贯手势
      if (holdDone && S.locked && S.unlockStep === 1) {
        if (e.clientX - startX > 24) {
          down = false;
          activeId = null;
          completeUnlock();
        }
        return;
      }

      dx = e.clientX - startX;
      if (Math.abs(dx) > 12 && !swiped) {
        swiped = true;
        stopHold(true);
        if (activeOverlay() === null) pager.classList.add("dragging");
      }
      if (swiped && activeOverlay() === null) {
        let offset = dx;
        if ((S.page === 0 && dx > 0) || (S.page === 3 && dx < 0)) {
          offset = dx * 0.28;
        }
        pager.style.setProperty("--drag", `${offset.toFixed(1)}px`);
      }
    });

    function finish(e) {
      if (!down) return;
      if (activeId !== null && e && e.pointerId !== activeId) return;
      down = false;
      activeId = null;
      const heldFor = performance.now() - pressStart;
      stopHold(!holdDone);

      pager.classList.remove("dragging");
      pager.style.setProperty("--drag", "0px");

      if (holdDone) return;

      if (swiped && Math.abs(dx) > 22) {
        clearTimeout(tapTimer);
        tapCount = 0;
        onSwipe(dx < 0 ? 1 : -1);
      } else if (!swiped && heldFor <= TAP_MAX_MS) {
        // 只有真正的“轻点”才继续执行页面动作；
        // 长按了但没满 1s 就松手 → 什么也不做，留在当前页面。
        registerTap();
      }
    }

    trackEl.addEventListener("pointerup", finish);
    trackEl.addEventListener("pointercancel", finish);
    // 窗口失焦 / 切后台时，丢弃正在蓄力的长按，避免 rAF 恢复后“补帧”误触发
    window.addEventListener("blur", () => {
      down = false;
      activeId = null;
      stopHold(true);
    });
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) return;
      down = false;
      activeId = null;
      stopHold(true);
    });
  }

  // 严格硬件约束：仅下方无显示触摸条可交互，屏幕本体为纯显示 OLED
  bindTouchGroove(tsTrack);
  bindTouchGroove(lidTouchStrip);

  /* ---------------------- 键盘快捷键 ---------------------- */
  let keyHoldActive = false;
  window.addEventListener("keydown", (e) => {
    if (e.target.tagName === "INPUT") return;
    if (e.key === "ArrowRight") { e.preventDefault(); onSwipe(1); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); onSwipe(-1); }
    else if (e.key === " ") { e.preventDefault(); onTap(); }
    else if ((e.key === "h" || e.key === "H") && !keyHoldActive) {
      keyHoldActive = true;
      startHold();
    }
  });
  window.addEventListener("keyup", (e) => {
    if (e.key === "h" || e.key === "H") {
      keyHoldActive = false;
      stopHold(!holdDone);
    }
  });
  window.addEventListener("blur", () => {
    keyHoldActive = false;
    stopHold(true);
  });

  /* ---------------------- 右侧场景模拟器绑定 ---------------------- */
  tempSlider.addEventListener("input", (e) => setTemp(Number(e.target.value)));

  tempPresets.forEach((btn) => {
    btn.addEventListener("click", () => {
      wake();
      S.charging = false;
      S.reminding = false;
      setTemp(Number(btn.dataset.temp));
      if (S.temp < 75) setPage(1);
    });
  });

  pageSegBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      wake();
      S.charging = false;
      S.reminding = false;
      if (S.temp >= 75) S.hotDismissed = true;
      renderOverlays();
      setPage(Number(btn.dataset.page));
    });
  });

  btnSip.addEventListener("click", () => {
    setPage(2);
    logSip(250);
  });

  btnRemind.addEventListener("click", () => {
    S.sleeping = false;
    S.locked = false;
    S.unlockStep = 0;
    resetLockVisual();
    S.charging = false;
    S.reminding = !S.reminding;
    renderOverlays();
    resetIdleTimer();
  });

  remindSegBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      S.remindAnim = btn.dataset.anim;
      S.sleeping = false;
      S.locked = false;
      S.unlockStep = 0;
      resetLockVisual();
      S.charging = false;
      S.unpowered = false;
      S.reminding = true;
      renderRemindAnim();
      renderOverlays();
      replayRemindAnim();
      resetIdleTimer();
    });
  });

  btnCharge.addEventListener("click", () => {
    S.sleeping = false;
    S.reminding = false;
    S.charging = !S.charging;
    renderOverlays();
    resetIdleTimer();
  });

  btnSleep.addEventListener("click", () => {
    if (S.sleeping || S.locked) {
      completeUnlock();
    } else {
      enterSleep();
    }
  });

  btnLowBat.addEventListener("click", () => {
    S.battery = 15;
    renderBattery();
    renderOverlays();
    resetIdleTimer();
  });

  btnReset.addEventListener("click", () => {
    clearInterval(S.uvTimer);
    clearTimeout(idleTimer);
    S.page = 0;
    S.temp = 45;
    S.hotDismissed = false;
    S.drankMl = 1250;
    S.bottleDrankMl = 250;
    S.lastSipMin = 12;
    S.battery = 84;
    S.uvRunning = false;
    S.uvDone = false;
    S.uvLeft = 60;
    S.sleeping = false;
    S.locked = false;
    S.unlockStep = 0;
    S.charging = false;
    S.unpowered = false;
    S.reminding = false;
    resetLockVisual();

    setTemp(45);
    renderHydration(false);
    renderUV();
    renderBattery();
    renderOverlays();
    setPage(0);
    gazeAt(0, 1800);
    hudFlash.classList.remove("show");
  });

  /* ---------------------- 视图模式切换（聚焦 vs 0.9" 实机立体） ---------------------- */
  function setMode(mode) {
    S.mode = mode === "lid3d" ? "lid3d" : "focus";
    stage.dataset.mode = S.mode;
    modeBtns.forEach((b) => b.classList.toggle("on", b.dataset.mode === S.mode));

    if (S.mode === "lid3d") {
      podMount.appendChild(oledFrame);
      setRot(S.rotY, false);
    } else {
      focusMount.appendChild(oledFrame);
    }
  }

  modeBtns.forEach((b) => b.addEventListener("click", () => setMode(b.dataset.mode)));

  /* ---------------------- 真 3D 旋转控制 ---------------------- */
  function setRot(deg, smooth = false) {
    S.rotY = Math.max(-70, Math.min(70, Math.round(deg)));
    pivot3d.classList.toggle("smooth", smooth);
    pivot3d.style.setProperty("--ry", `${S.rotY}deg`);
    // 圆柱高光与模组接触阴影随旋转微移，增强立体质感
    cylAssembly.style.setProperty("--spec-x", `${(-40 + S.rotY * 0.55).toFixed(1)}px`);
    moduleShadow.style.transform = `translate3d(${(-S.rotY * 0.16).toFixed(1)}px, 0, calc(var(--cyl-r) - 2px))`;
    rotSlider.value = S.rotY;
    rotOut.textContent = `${S.rotY}°`;
  }

  rotSlider.addEventListener("input", (e) => setRot(Number(e.target.value), false));
  rotReset.addEventListener("click", () => setRot(0, true));

  /* ---------------------- 设备状态：未连接电源 ---------------------- */
  btnPower.addEventListener("click", () => {
    if (S.unpowered) {
      S.unpowered = false;
    } else {
      S.sleeping = false;
      S.locked = false;
      S.charging = false;
      S.reminding = false;
      S.unpowered = true;
    }
    renderOverlays();
    resetIdleTimer();
  });

  /* ---------------------- 初始化 ---------------------- */
  setTemp(S.temp);
  renderHydration(false);
  renderUV();
  renderBattery();
  renderRemindAnim();
  renderOverlays();
  setPage(0);
  setMode("focus");
  startGaze();

})();
