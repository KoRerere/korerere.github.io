/* ============================================================
   Smart Lid — Apple 风格极简交互逻辑
   原则：无锁屏门槛 · 一瞥即得 · 防误触按需触发 · 环境态自动接管
   ============================================================ */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  const LOW_BATTERY = 20;           // 低于此电量：连接点 / 充电边缘进度转红
  const CHARGE_SWEEP_MS = 1300;     // 插电后边缘渐变跑到当前电量的时长
  const GLANCE_WATER_NECK_TOP = 4.2;   // 水温页水量图标：瓶口全满水位（SVG 用户坐标）
  const GLANCE_WATER_BOTTOM = 28;    // 空瓶水位（落在瓶身裁剪区之下）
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
  const sbTime = $("#sbTime");
  const pageDots = $("#pageDots");
  const dots = $$("#pageDots i");
  const hudFlash = $("#hudFlash");
  const hudIcon = $("#hudIcon");
  const hudText = $("#hudText");

  // 杯盖
  const vLid = $("#viewLid");
  const lidRays = $("#lidRays");
  const lidHoldCircle = $("#lidHoldCircle");
  const lidState = $("#lidState");
  const simLidVal = $("#simLidVal");
  const lidSegBtns = $$("#lidSeg button");
  const lidLockSeg = $("#lidLockSeg");
  const lidLockSegBtns = $$("#lidLockSeg button");
  const lidLock = $("#lidLock");
  const lidLockState = $("#lidLockState");

  // 入户页
  const petStage = $("#petStage");
  const petSprite = $(".pet", petStage);
  const botEyeL = $("#botEyeL");
  const botEyeR = $("#botEyeR");
  const botEyeMatL = $("#botEyeMatL");
  const botEyeMatR = $("#botEyeMatR");
  const botLidL = $("#botLidL");
  const botLidR = $("#botLidR");
  const botPop = $(".bot-pop", petStage);
  const homeTemp = $("#homeTemp");
  const homeTempBlock = $("#homeTempBlock");

  // 极细无显示电容触摸条（唯一交互入口：点击 / 连点 / 长按 / 左右滑）
  const tsTrack = $("#tsTrack");

  // 水温页
  const tempValue = $("#tempValue");
  const thermalKnob = $("#thermalKnob");
  const glanceNum = $("#glanceNum");
  const homeWaterFill = $("#homeWaterFill");
  const glanceWater = $("#glanceWater");

  // 饮水页
  const hydroRingBox = $("#hydroRingBox");
  const hydroLiters = $("#hydroLiters");
  const hydroPct = $("#hydroPct");
  const hydroBars = $$("#hydroBars i");

  // UV 页
  const uvStage = $("#uvStage");
  const uvSec = $("#uvSec");
  const uvStatus = $("#uvStatus");

  // 状态栏
  const sbLinkDot = $("#sbLinkDot");
  const sbBatt = $("#sbBatt");

  // 覆盖层
  const ovHot = $("#ovHot");
  const hotTemp = $("#hotTemp");
  const ovLidWarn = $("#ovLidWarn");
  const ovCharge = $("#ovCharge");
  const ovLowBat = $("#ovLowBat");
  const ovShutdown = $("#ovShutdown");
  const shutdownPct = $("#shutdownPct");
  const lowBatPct = $("#lowBatPct");
  const ovUvAdjust = $("#ovUvAdjust");
  const uvAdjustSec = $("#uvAdjustSec");
  const uvAdjustValue = $("#uvAdjustValue");
  const chargePct = $("#chargePct");
  const chargeEdgePath = $("#chargeEdgePath");
  const ovRemind = $("#ovRemind");
  const remindScene = $("#remindScene");
  const ovSleep = $("#ovSleep");
  const ovLock = $("#ovLock");
  const edgeRing = $("#edgeRing");
  const edgeRun = $(".edge-run");
  const edgeRunLine = $("#edgeRunLine");

  // 右侧模拟器
  const tempSlider = $("#tempSlider");
  const simTempVal = $("#simTempVal");
  const tempPresets = $$(".preset-row button");
  const pageSegBtns = $$("#pageSeg button");
  const btnSip = $("#btnSip");
  const btnRemind = $("#btnRemind");
  const btnCharge = $("#btnCharge");
  const btnFull = $("#btnFull");
  const btnSleep = $("#btnSleep");
  const btnReset = $("#btnReset");
  const btnLowBat = $("#btnLowBat");
  const btnShutdown = $("#btnShutdown");
  const btnPower = $("#btnPower");
  const remindSegBtns = $$("#remindSeg button");

  // ?screen=xxx：只展示某个界面（overview.html 用），普通打开时为 null
  const EMBED_SCREEN = new URLSearchParams(location.search).get("screen");

  /* ---------------------- 应用状态 ---------------------- */
  const S = {
    page: 0,           // 0:杯盖 1:入户 2:水温 3:饮水 4:UV
    lid: "closed",     // closed | half | open
    lidLocked: false,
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
    uvTotal: 60,
    uvAdjust: 60,
    uvAdjustOpen: false,
    uvTimer: null,

    // 视图与 3D 旋转
    mode: "focus",     // focus | lid3d
    rotY: 0,

    // 环境覆盖态（优先级：sleep > lock > lowbat > uvadj > charge > unpowered > remind > hot）
    sleeping: false,
    locked: false,
    peek: false,       // 亮屏但未解锁：先看首页和状态灯环，一操作就转到「长按解锁」
    unlockStep: 0,     // 0: 需长按 1s  1: 已验证，需右滑解锁
    charging: false,
    unpowered: false,
    reminding: false,
    remindAnim: "pet", // pet | suction | fill | drip | pulse
    lowBatAck: false,
    shutdown: null,       // null | "warn"（即将关机提示）| "off"（已关机黑屏）     // 低电提示是否已被用户确认收起
  };

  /* ---------------------- 全屏居中大图标瞬时反馈 HUD ---------------------- */
  // UV 打开 / 关闭（Figma 17:123、3:1496，52×52 @1x）：打开 = 太阳原地转；关闭 = 转着被斜线切停（连切 3 次）。
  // 动画在 style.css 的 .uvt-*；关闭动画停下后的静止画面就是设计稿。
  function uvToggleIcon(state) {
    const rays = Array.from({ length: 8 }, (_, i) => {
      const [inner, outer] = i % 2 ? [15.935, 21.141] : [16.033, 21.233];
      const cut = i === 3 || i === 7 ? ' class="uvt-cut"' : ""; // 右下、左上：被斜线切掉的两道光
      return `<line${cut} x1="26" y1="${(26 - inner).toFixed(3)}" x2="26" y2="${(26 - outer).toFixed(3)}" transform="rotate(${i * 45} 26 26)"/>`;
    }).join("");
    const slash = `class="uvt-slash" pathLength="1" x1="8.666" y1="8.666" x2="43.333" y2="43.333"`;
    const off = state === "off";
    return `<svg class="uvt ${state}" viewBox="0 0 52 52" fill="none" stroke="currentColor" stroke-width="4.333" stroke-linecap="round" aria-hidden="true">
      ${off ? `<mask id="uvtCut" maskUnits="userSpaceOnUse" x="0" y="0" width="52" height="52">
        <rect width="52" height="52" fill="#fff" stroke="none"/>
        <line ${slash} stroke="#000" stroke-width="9.964" stroke-linecap="butt"/>
      </mask>` : ""}
      <g class="uvt-rays">${rays}</g>
      <circle cx="26" cy="26" r="8.233"${off ? ' mask="url(#uvtCut)"' : ""}/>
      ${off ? `<line ${slash}/>` : ""}
    </svg>`;
  }

  const HUD_ICONS = {
    drop: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2.6C12 2.6 5.5 10.1 5.5 14.8a6.5 6.5 0 0 0 13 0C18.5 10.1 12 2.6 12 2.6z"/></svg>`,
    uv: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M19.1 4.9l-1.8 1.8M6.7 17.3l-1.8 1.8"/></svg>`,
    uvTurnOn: uvToggleIcon("on"),
    uvTurnOff: uvToggleIcon("off"),
    check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 13l4.5 4.5L19.5 7"/></svg>`,
    uvDone: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 13l4.5 4.5L19.5 7"/></svg>`,
    bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    bellOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M3 3l18 18"/></svg>`,
    lid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 11h15v6.5a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3V11Z"/><path d="M3.5 11V9.2a1.7 1.7 0 0 1 1.7-1.7h13.6a1.7 1.7 0 0 1 1.7 1.7V11"/><path d="M12 7.5V11"/></svg>`,
    lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="10" width="18" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 10 0v3"/><circle cx="12" cy="16" r="2.1" fill="currentColor" stroke="none"/></svg>`,
    lockOpen: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="10" width="18" height="12" rx="2"/><path d="M7 10V7a5 5 0 0 1 9.33-2.5"/><circle cx="12" cy="16" r="2.1" fill="currentColor" stroke="none"/></svg>`,
  };

  // 电池图标：内部电量条按当前电量填充
  function batteryIcon(pct) {
    const w = Math.max(1.2, (Math.max(0, Math.min(100, pct)) / 100) * 13.6);
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="7.5" width="17" height="9" rx="2.4"/><path d="M21.5 10.6v2.8"/><rect x="4.2" y="9.2" width="${w.toFixed(2)}" height="5.6" rx="1.2" fill="currentColor" stroke="none"/></svg>`;
  }

  let hudTimer = null;
  function showHud(iconKey, text, tone = "default", duration = 900) {
    hudIcon.innerHTML = iconKey === "battery" ? batteryIcon(S.battery) : (HUD_ICONS[iconKey] || "");
    hudText.textContent = text;
    hudText.classList.toggle("num", /^[+\d%]+$/.test(text));
    hudFlash.dataset.tone = tone;
    hudFlash.dataset.icon = iconKey;
    hudFlash.classList.add("show");
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => {
      hudFlash.classList.remove("show");
      renderEdge();
    }, duration);
    renderEdge();
  }

  /* ---------------------- 屏幕边缘的圆环 ---------------------- */
  // 原来各页中间的大圆环都画在屏幕边缘，和充电同一条路径：
  //   首页 / 水温：杯盖锁的状态，上锁绿、未锁红；UV 运行时未锁 = 紫，上锁 = 绿紫轮流呼吸
  //   饮水：今日进度；UV：蓄力与倒计时；长按解锁：蓄力；未盖好页保留原来的圆环
  // 所有全屏通知（锁定 / 开锁、UV 打开 / 关闭 / 完成等）都不带边。
  let edgeHold = null; // 长按蓄力中：{ tone, p }
  let edgeKey = "";    // 当前画的是哪一种进度，换了就重新起跑

  // 轻点不闪进度：按住 0.18 秒后边缘才开始走，满 1 秒正好走完一圈
  function holdEdge(tone, raw) {
    const r = (raw - .18) / .82;
    edgeHold = r <= 0 ? null : { key: "hold", tone, p: 1 - Math.pow(1 - r, 1.45) };
    renderEdge();
  }

  function edgeState() {
    if (hudFlash.classList.contains("show")) return "hud";
    if (edgeHold) return edgeHold;
    const ov = activeOverlay();
    if (ov === "lock") return { key: "lock", tone: "blue", p: S.unlockStep === 1 ? 1 : 0 };
    if (ov === "uvadj") return "uv";
    if (ov !== null) return "off";
    if (S.page === 0) return "off"; // 未盖好页保留原来的圆环，不带边
    if (S.page === 3) return { key: "hydro", tone: "blue", p: Math.min(1, S.drankMl / S.goalMl), motion: "smooth" };
    if (S.page === 4) {
      if (S.uvDone) return { key: "done", tone: "green", p: 1 };
      if (!S.uvRunning) return { key: "uv-idle", tone: "violet", p: 0 };
      const total = S.uvTotal || 60;
      // 每秒一跳，提前补上这一秒，结束时正好走满
      return { key: "uv", tone: "violet", p: Math.min(1, (total - S.uvLeft + 1) / total), motion: "ticking" };
    }
    if (S.uvRunning) return S.lidLocked ? "both" : "uv";
    return "lock";
  }

  function renderEdge() {
    const st = edgeState();
    edgeRing.dataset.lock = S.lidLocked ? "locked" : "open";
    if (typeof st === "string") {
      edgeRing.dataset.mode = st === "hud" ? "off" : st;
      if (st !== "hud") edgeKey = ""; // 通知只是盖住，收起后进度接着走
      return;
    }
    edgeRing.dataset.mode = "run";
    edgeRun.dataset.tone = st.tone;
    edgeRun.classList.toggle("empty", st.p <= 0);
    if (st.key !== edgeKey) {
      edgeKey = st.key;
      edgeRun.classList.remove("smooth", "ticking");
      if (st.motion === "smooth") {
        // 像充电一样，进页面时从 12 点跑到当前进度
        edgeRunLine.style.strokeDashoffset = "100";
        void edgeRunLine.getBoundingClientRect();
        edgeRun.classList.add("smooth");
      }
    } else if (st.motion) {
      edgeRun.classList.add(st.motion);
    }
    edgeRunLine.style.strokeDashoffset = (100 - st.p * 100).toFixed(2);
  }

  /* ---------------------- 杯盖状态 ---------------------- */
  // Figma 75:506：直径 94、描边 10、虚线 2 / 2（@1x）→ 一圈 74 根，内外半径 84 / 104（@2x）
  const LID_RAY_COUNT = 74;
  const LID_RAY_INNER = 84;
  const LID_RAY_OUTER = 104;
  const LOCK_C = 2 * Math.PI * 80; // 长按蓄能圆环 r=80
  const LID_META = {
    closed: { word: "未盖好", label: "已盖好", tone: "green" },
    half: { word: "半开", label: "半开半关", tone: "amber" },
    open: { word: "开盖", label: "开盖", tone: "cyan" },
    loose: { word: "未盖好", label: "未盖好", tone: "red" },
  };

  function setLidRaysShape(shape) {
    const isWave = shape === "wave";
    const lines = lidRays.children;
    for (let i = 0; i < lines.length; i++) {
      const a = (i / LID_RAY_COUNT) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      // 长短交替：一圈 5 组主波浪 + 11 组细碎波纹
      const wave = isWave ? Math.sin(a * 5) * 4.4 + Math.sin(a * 11) * 1.3 : 0;
      const outer = LID_RAY_OUTER + wave;
      lines[i].setAttribute("x2", (110 + cos * outer).toFixed(2));
      lines[i].setAttribute("y2", (110 + sin * outer).toFixed(2));
    }
  }

  function setLidHoldReveal(progress) {
    const p = Math.max(0, Math.min(1, progress));
    // 与解锁页同款：灰色轨道 + 渐变进度环，从 12 点顺时针蓄满
    lidHoldCircle.style.strokeDashoffset = (LOCK_C * (1 - p)).toFixed(2);
    const visible = Math.round(Math.max(0, Math.min(1, progress)) * LID_RAY_COUNT);
    Array.from(lidRays.children).forEach((ray, i) => {
      ray.classList.toggle("hold-hidden", i >= visible);
    });
  }

  function buildLidRays() {
    const ns = "http://www.w3.org/2000/svg";
    for (let i = 0; i < LID_RAY_COUNT; i++) {
      const a = (i / LID_RAY_COUNT) * Math.PI * 2;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      const line = document.createElementNS(ns, "line");
      line.setAttribute("x1", (110 + cos * LID_RAY_INNER).toFixed(2));
      line.setAttribute("y1", (110 + sin * LID_RAY_INNER).toFixed(2));
      line.setAttribute("class", "lid-ray");
      lidRays.appendChild(line);
    }
    setLidRaysShape("uniform"); // 每根条一样长
  }

  function renderLid() {
    const meta = LID_META[S.lid];
    vLid.dataset.lid = S.lid;
    const blueRing = (S.lid === "half" || S.lid === "open") && !S.lidLocked;
    vLid.dataset.ring = blueRing ? "blue" : "gray";
    vLid.setAttribute("aria-label", `杯盖状态：${meta.label}，${S.lidLocked ? "已锁定" : "已开锁"}`);
    lidState.textContent = meta.word;
    simLidVal.textContent = meta.label;
    lidSegBtns.forEach((btn) => btn.classList.toggle("on", btn.dataset.lid === S.lid));
    const holding = vLid.classList.contains("holding");
    setLidRaysShape("uniform"); // 不再用波浪长短条，所有条等长
    if (!holding) {
      setLidHoldReveal(1);
      // 松手后把进度环归零（环本身只在长按时可见）
      lidHoldCircle.style.strokeDashoffset = LOCK_C.toFixed(2);
    }
    lidLock.classList.toggle("locked", S.lidLocked);
    lidLockState.textContent = S.lidLocked ? "已锁定" : "已开锁";
    // 演示控制：只有已盖好时才出现「锁定 / 开锁」
    lidLockSeg.hidden = S.lid === "loose";
    lidLockSegBtns.forEach((btn) => btn.classList.toggle("on", (btn.dataset.locked === "1") === S.lidLocked));
    renderEdge();
  }

  function setLidState(state, announce = true) {
    if (!LID_META[state] || S.lid === state) return false;
    S.lid = state;
    renderLid();
    renderLidPrompt();
    if (state !== "loose" && S.page === 0) setPage(1);
    if (announce && state !== "loose") showHud("lid", LID_META[state].label, LID_META[state].tone, 1000);
    renderOverlays();
    return true;
  }

  function toggleLidLock() {
    S.lidLocked = !S.lidLocked;
    renderLid();
    if (S.lidLocked) {
      showHud("lock", "已锁定", "green", 1000);
    } else {
      showHud("lockOpen", "已开锁", "red", 1000);
    }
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
    syncSleepy(mood === "sleepy");
    petSprite.setAttribute("aria-label", `饮水小机器人，${MOOD_LABEL[mood]}`);
    homeTemp.textContent = String(S.temp);
    homeTempBlock.setAttribute("aria-label", `水温 ${S.temp} 摄氏度`);
  }

  function petHome() {
    if (sleepyOn) {
      // 困的时候戳它：猛地一抖半睁眼，然后又慢慢睡回去
      sleepyStart = performance.now() - (SLEEPY_CYCLE - 2900);
      return;
    }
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
    if (sleepyOn) {
      scheduleGaze(2000); // 打盹时视线由 sleepyFrame 接管
      return;
    }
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
    if (sleepyOn) return;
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

  /* ---------------------- 困倦：打盹循环 ---------------------- */
  // 原创动作，参考“软球体伙伴”的气质：眼皮从上往下慢慢垂、头一点一点往下沉，
  // 睡着后飘 Zzz，过一会儿猛地一抖半睁眼，再继续往下垂。一圈约 7.6s。
  // 眼皮 = 每只眼在自身坐标里的裁切矩形：open 1 → 全睁；0 → 只剩眼底一弯“碗”形。
  const LID_OPEN_Y = -20;   // 完全不裁
  const LID_SHUT_Y = 9.6;   // 只留眼底 ≈ 5px 高的弧
  const LID_TILT = 7;       // 眼皮外侧下垂（度）
  const SLEEPY_GAZE = { yaw: -4, pitch: 0, roll: 5, wx: 1.14 };
  const SLEEPY_NOD_PITCH = -10; // 点头时视线再往下沉
  const SLEEPY_CYCLE = 7600;
  // [ms, open, nod] —— 段间用 smoothstep 过渡；惊醒那一段单独用快速缓出
  const SLEEPY_KEYS = [
    [0, 0.06, 1],
    [380, 0.56, 0],     // 一抖：半睁眼、头抬起
    [1300, 0.5, 0.05],
    [1520, 0.12, 0.1],  // 慢慢眨一下（撑不住）
    [1900, 0.44, 0.12],
    [2900, 0.4, 0.22],
    [4700, 0.16, 0.7],  // 眼皮往下坠，头往下点
    [5150, 0.24, 0.6],  // 再撑一下
    [6200, 0.05, 1],    // 睡着
    [7600, 0.06, 1],
  ];
  let sleepyOn = false;
  let sleepyRAF = 0;
  let sleepyStart = 0;
  let sleepyFromGaze = null;
  let lidOpen = 1;

  const smooth = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;

  function sleepySample(ms) {
    const p = ms % SLEEPY_CYCLE;
    for (let i = 0; i < SLEEPY_KEYS.length - 1; i++) {
      const [t0, o0, n0] = SLEEPY_KEYS[i];
      const [t1, o1, n1] = SLEEPY_KEYS[i + 1];
      if (p <= t1) {
        const u = (p - t0) / (t1 - t0);
        const e = i === 0 ? 1 - Math.pow(1 - u, 3) : smooth(u);
        return { open: lerp(o0, o1, e), nod: lerp(n0, n1, e) };
      }
    }
    return { open: 0.06, nod: 1 };
  }

  function setLids(open) {
    lidOpen = open;
    const y = lerp(LID_SHUT_Y, LID_OPEN_Y, open);
    const tilt = LID_TILT * Math.min(1, (1 - open) * 1.6);
    botLidL.setAttribute("y", y.toFixed(2));
    botLidR.setAttribute("y", y.toFixed(2));
    botLidL.setAttribute("transform", `rotate(${(-tilt).toFixed(2)} 0 ${y.toFixed(2)})`);
    botLidR.setAttribute("transform", `rotate(${tilt.toFixed(2)} 0 ${y.toFixed(2)})`);
  }

  function sleepyFrame(now) {
    const el = now - sleepyStart;
    // 进入困倦时先从当前视线 / 全睁眼过渡 900ms，再进入循环（从“慢慢垂”那段开始）
    const blend = smooth(Math.min(1, el / 900));
    const { open, nod } = sleepySample(el + 2900);
    const g = {
      yaw: SLEEPY_GAZE.yaw,
      pitch: SLEEPY_GAZE.pitch + SLEEPY_NOD_PITCH * nod,
      roll: SLEEPY_GAZE.roll + 3 * nod,
      wx: SLEEPY_GAZE.wx,
    };
    const f = sleepyFromGaze;
    gazeCurrent = {
      yaw: lerp(f.yaw, g.yaw, blend),
      pitch: lerp(f.pitch, g.pitch, blend),
      roll: lerp(f.roll, g.roll, blend),
      wx: lerp(f.wx, g.wx, blend),
    };
    renderEyes(gazeCurrent);
    setLids(lerp(1, open, blend));
    // 头跟着点：整体往下沉一点并轻微歪头
    const n = nod * blend;
    botPop.style.transform = `translateY(${(n * 2.6).toFixed(2)}px) rotate(${(n * -2.5).toFixed(2)}deg)`;
    petStage.classList.toggle("dozing", blend >= 1 && open < 0.2);
    sleepyRAF = requestAnimationFrame(sleepyFrame);
  }

  function syncSleepy(on) {
    if (on === sleepyOn) return;
    sleepyOn = on;
    cancelAnimationFrame(sleepyRAF);
    cancelAnimationFrame(gazeRAF);
    if (on) {
      petStage.classList.remove("blinking", "wink-l", "wink-r", "petted");
      sleepyFromGaze = { ...gazeCurrent };
      sleepyStart = performance.now();
      sleepyRAF = requestAnimationFrame(sleepyFrame);
      return;
    }
    // 醒来：眼皮 260ms 抬起，头回正，视线恢复漂移
    petStage.classList.remove("dozing");
    botPop.style.transform = "";
    const from = lidOpen;
    const t0 = performance.now();
    const wake = (now) => {
      const t = Math.min(1, (now - t0) / 260);
      setLids(lerp(from, 1, 1 - Math.pow(1 - t, 3)));
      if (t < 1 && !sleepyOn) sleepyRAF = requestAnimationFrame(wake);
    };
    sleepyRAF = requestAnimationFrame(wake);
    animateGazeTo(BASE_GAZE, 700);
    scheduleGaze(1400);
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
    S.peek = false;
    S.unlockStep = 0;
    S.uvAdjustOpen = false;
    resetLockVisual();
    renderOverlays();
  }

  // 亮屏：直接看到首页和状态灯环，此时屏幕仍是锁着的
  function wakeToHome() {
    S.sleeping = false;
    S.locked = true;
    S.peek = true;
    S.unlockStep = 0;
    resetLockVisual();
    setPage(1);
    gazeAt(1, 1700);
    renderOverlays();
    resetIdleTimer();
  }

  function isPeeking() {
    return S.locked && S.peek && !S.sleeping;
  }

  // 亮屏后想操作：转到「长按解锁」
  function askUnlock() {
    S.peek = false;
    S.unlockStep = 0;
    resetLockVisual();
    renderOverlays();
    resetIdleTimer();
  }

  function resetLockVisual() {
    ovLock.classList.remove("ready", "holding");
    ovLock.style.setProperty("--p", "0");
    edgeHold = null;
  }

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    if (EMBED_SCREEN !== null) return; // 总览里的界面不自动息屏
    if (S.shutdown || S.sleeping || S.charging || S.uvRunning) return;
    const delay = S.locked ? LOCK_IDLE_MS : AUTO_SLEEP_MS;
    idleTimer = setTimeout(() => {
      if (!S.sleeping && !S.charging && !S.uvRunning) {
        enterSleep();
      }
    }, delay);
  }

  /* ---------------------- 页面切换 ---------------------- */
  // 杯盖页（第 0 页）只在杯盖「未盖好」时存在
  function lidPrompt() {
    return S.lid === "loose";
  }

  function firstPage() {
    return lidPrompt() ? 0 : 1;
  }

  function renderLidPrompt() {
    dots[0].classList.add("off"); // 设计稿：杯盖页不占页码点，始终 4 个点
    pageSegBtns[0].classList.toggle("off", !lidPrompt());
  }

  // 状态栏 / 页码点的显隐：设计稿里这些界面是整屏画面，不带状态栏
  const NO_STATUS = new Set(["sleep", "lock", "uvadj", "lidwarn", "lowbat", "shutdown"]);
  function renderChrome(ov) {
    const onLid = ov === null && S.page === 0;
    statusBar.style.opacity = NO_STATUS.has(ov) || onLid ? "0" : "1";
    pageDots.style.opacity = ov !== null || onLid ? "0" : "1";
  }

  function setPage(index) {
    S.page = Math.max(firstPage(), Math.min(4, index));
    pager.style.setProperty("--page", S.page);
    renderChrome(activeOverlay());
    views.forEach((v, i) => v.classList.toggle("active", i === S.page));
    dots.forEach((d, i) => d.classList.toggle("on", i === S.page));
    pageSegBtns.forEach((b, i) => b.classList.toggle("on", i === S.page));
    renderEdge();
    resetIdleTimer();
  }

  /* ---------------------- 水温渲染 ---------------------- */
  function getThermalInfo(t) {
    if (t <= 15) return { zone: "cold", label: "COLD" };
    if (t <= 55) return { zone: "warm", label: "IDEAL" };
    if (t < 75)  return { zone: "hot",  label: "WARM" };
    return { zone: "danger", label: "HOT" };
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
    tempSlider.style.setProperty("--p", `${knobPct(S.temp).toFixed(1)}%`);
    simTempVal.innerHTML = `${S.temp}<span class="u">°C</span>`;
    simTempVal.dataset.zone = info.zone;
    tempPresets.forEach((b) => b.classList.toggle("on", Number(b.dataset.temp) === S.temp));

    renderOverlays();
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

    // 水位宽度：水温页瓶子水位和入户页进度条共用一个百分比，永远同步
    const levelPct = `${(bottleLevel * 100).toFixed(1)}%`;
    glanceNum.innerHTML = `${bottleLeftMl}<span>ml</span>`;
    homeWaterFill.style.width = levelPct;
    if (glanceWater) glanceWater.style.transform = `translateY(${waterY.toFixed(2)}px)`;

    renderEdge(); // 今日进度画在屏幕边缘
    hydroPct.innerHTML = `${pct}<span>%</span>`;
    hydroLiters.textContent = `${liters}L`;

    // 手环风格微柱状图：根据今日已喝次数点亮对应柱子（高度与设计稿一致）
    const sips = Math.max(1, Math.min(6, Math.round(S.drankMl / 250)));
    const heights = [60, 100, 63, 30, 83, 100];
    hydroBars.forEach((bar, idx) => {
      bar.classList.toggle("is-off", idx >= sips);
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
  const UV_MIN = 10;
  const UV_MAX = 300;
  const UV_STEP = 10;
  let uvBumpTimer = null;

  function renderUV() {
    uvStage.classList.toggle("running", S.uvRunning);
    uvStage.classList.toggle("done", S.uvDone);
    uvSec.innerHTML = `${S.uvLeft}<span>s</span>`;

    if (S.uvRunning) {
      uvStatus.textContent = "长按关闭";
    } else if (S.uvDone) {
      uvStatus.textContent = "UV 已完成";
    } else {
      uvStatus.textContent = "长按开启";
    }
    renderEdge();
  }

  function renderUvAdjust() {
    uvAdjustSec.textContent = String(S.uvAdjust);
  }

  function openUvAdjust() {
    S.uvAdjustOpen = true;
    S.uvAdjust = 60; // 每次弹出默认 60s
    renderUvAdjust();
    setPage(4);
    renderOverlays();
    resetIdleTimer();
  }

  function adjustUv(delta) {
    const next = Math.max(UV_MIN, Math.min(UV_MAX, S.uvAdjust + delta));
    if (next === S.uvAdjust) return;
    S.uvAdjust = next;
    renderUvAdjust();
    uvAdjustValue.classList.remove("bump");
    void uvAdjustValue.offsetWidth;
    uvAdjustValue.classList.add("bump");
    clearTimeout(uvBumpTimer);
    uvBumpTimer = setTimeout(() => uvAdjustValue.classList.remove("bump"), 180);
    resetIdleTimer();
  }

  function startUvFromAdjust() {
    const duration = S.uvAdjust;
    S.uvAdjustOpen = false;
    renderOverlays();
    toggleUV(duration);
    resetIdleTimer();
  }

  function toggleUV(duration) {
    if (S.uvRunning) {
      clearInterval(S.uvTimer);
      S.uvRunning = false;
      S.uvDone = false;
      S.uvLeft = 60;
      S.uvTotal = 60;
      renderUV();
      showHud("uvTurnOff", "UV · 关闭", "violet", 4800);
      resetIdleTimer();
      return;
    }

    if (typeof duration === "number") {
      S.uvTotal = Math.max(UV_MIN, Math.min(UV_MAX, Math.round(duration)));
    }
    S.uvRunning = true;
    S.uvDone = false;
    S.uvLeft = S.uvTotal || 60;
    clearTimeout(idleTimer); // UV 杀菌进行中保持亮屏
    renderUV();
    showHud("uvTurnOn", "UV · 打开", "violet", 1900);

    clearInterval(S.uvTimer);
    S.uvTimer = setInterval(() => {
      S.uvLeft -= 1;
      if (S.uvLeft <= 0) {
        clearInterval(S.uvTimer);
        S.uvRunning = false;
        S.uvDone = true;
        S.uvLeft = 0;
        renderUV();
        showHud("uvDone", "UV 已完成", "green", 2400); // 可能在别的页面弹出，要写明是 UV
        resetIdleTimer();
      } else {
        renderUV();
      }
    }, 1000);
  }

  /* ---------------------- 充电边缘进度：插电后跑到当前电量 ---------------------- */
  let chargeRAF = 0;
  let chargeStartTimer = null;
  let chargeSettleTimer = null;
  let chargeLevel = 0;   // 当前已经画到的进度 0..1
  let chargeTo = 0;

  // 边缘路径 pathLength=100：dashoffset 100 → 0 就是“从 12 点顺时针填满一圈”。
  function paintCharge(p) {
    p = Math.max(0, Math.min(1, p));
    chargeLevel = p;
    chargeEdgePath.style.strokeDashoffset = (100 - p * 100).toFixed(2);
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
    // 设计稿：顶部右侧是连接点 + 具体电量，低电量时只有圆点变红（Figma 11:1504）
    const low = S.battery < LOW_BATTERY;
    if (!low) S.lowBatAck = false;
    sbLinkDot.classList.toggle("low", low);
    sbBatt.textContent = `${S.battery}%`;
    sbLinkDot.title = low ? `Low battery · ${S.battery}%` : "Connected";
    chargePct.innerHTML = `${S.battery}<span>%</span>`;
    ovCharge.classList.toggle("low", low);
    ovCharge.classList.toggle("full", S.battery >= 100); // 充满：闪电只灌一次就停住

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
    if (S.shutdown) return "shutdown";
    if (S.sleeping) return "sleep";
    if (S.locked && !S.peek) return "lock";
    if (S.battery < LOW_BATTERY && !S.lowBatAck) return "lowbat";
    if (S.uvAdjustOpen) return "uvadj";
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

  /* ---------------------- 提醒：小蓝喝水 ---------------------- */
  // 一轮 10.6s：口渴 → 拿杯 → 喝四口（颜色从下往上恢复）→ 放杯、开心蹦两下 → 慢慢又渴
  const PD_LOOP = 10600;
  const PD_GULPS = [3500, 4120, 4740, 5360];
  const pd = {};
  ["Body", "Mouth", "Fill", "FillBack", "EyeL", "EyeR", "EyeMatL", "EyeMatR", "LidL", "LidR", "Sweat", "Cup", "Level", "Surf"]
    .forEach((k) => (pd[k] = $(`#pd${k}`)));
  const pdPaws = $$(".pd-paw");
  const pdJoy = $$(".pd-joy");
  const pdHearts = $$(".pd-heart");
  let pdRAF = 0;
  let pdStart = 0;
  const PD_IN = 900; // 进场过渡
  const pdTitle = $(".pd-title");
  let pdHome = BASE_GAZE;

  // 关键帧取样：[[ms, v], ...]，段间 smoothstep
  function pdKey(t, keys) {
    if (t <= keys[0][0]) return keys[0][1];
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i][0]) {
        const [t0, v0] = keys[i - 1];
        const [t1, v1] = keys[i];
        return lerp(v0, v1, smooth((t - t0) / (t1 - t0)));
      }
    }
    return keys[keys.length - 1][1];
  }

  // 到 t 为止喝下的比例（0–1），按口递进
  function pdDrunk(t) {
    return PD_GULPS.reduce((s, g) => s + smooth(Math.max(0, Math.min(1, (t - g) / 620))), 0) / PD_GULPS.length;
  }

  // 身体里的水量：比入口慢半拍，把一口一口抹成连续上涨
  function pdVolume(t) {
    if (t >= 9800) return 1 - smooth(Math.min(1, (t - 9800) / 800));
    let s = 0;
    for (let i = 0; i < 10; i++) s += pdDrunk(t - i * 62);
    return s / 10;
  }

  // 圆里装多少水 → 水面多高：两头窄涨得快，中间宽涨得慢
  function pdSurfaceY(v) {
    let lo = -1;
    let hi = 1;
    for (let i = 0; i < 14; i++) {
      const m = (lo + hi) / 2;
      const filled = (Math.acos(m) - m * Math.sqrt(1 - m * m)) / Math.PI;
      if (filled > v) lo = m;
      else hi = m;
    }
    return ((lo + hi) / 2) * 72;
  }

  // pre：进场过渡，1 = 首页那只小蓝的样子，0 = 口渴的样子
  function pdPose(t, pre = 0) {
    // 每一口：咽下去时身体轻轻一缩一鼓；喝掉的量按口递进
    let gulp = 0;
    PD_GULPS.forEach((g) => {
      const u = (t - g) / 520;
      if (u > 0 && u < 1) gulp = Math.sin(u * Math.PI);
    });
    const drunk = pdDrunk(t);

    // 身体：始终是正圆；口渴时整体略往下沉、均匀喘气；喝完弹一下
    const dry = pdKey(t, [[0, 1], [2000, 1], [2600, .35], [3400, .2], [5900, 0], [9900, 0], [10600, 1]]);
    const pant = Math.sin((t / 1000) * 2 * Math.PI * .7) * .012 * dry;
    const hop = pdKey(t, [[6950, 0], [7080, -.35], [7290, 1], [7510, 0], [7610, -.28], [7800, .75], [8000, 0], [8090, -.14], [8240, 0]]);
    const sy = 1 + pant - .015 * gulp + .04 * hop;
    const sx = 1 + pant + .012 * gulp - .025 * hop;
    const x = pdKey(t, [[1800, 120], [2350, 94], [6500, 94], [7000, 120]]);
    const y = 200 + 5 * dry + 72 * (1 - sy) - 12 * Math.max(0, hop) - 45 * pre;
    const lean = pdKey(t, [[0, 3], [2000, 3], [2700, 0], [3400, -5], [5880, -9], [6500, 0], [9900, 0], [10600, 3]])
      + 6 * Math.sin((t - 7080) / 1000 * 2 * Math.PI * 1.1) * pdKey(t, [[7000, 0], [7200, 1], [7900, 1], [8240, 0]]);
    pd.Body.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${(lean * (1 - pre)).toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)})`);

    // 颜色恢复：水面始终水平（抵消身体倾斜），两层波浪错开走；涨得快时起伏大，越靠近头脚越平
    const lv = Math.max(pre, pdVolume(t));
    const rate = pre ? .5 : Math.min(1, Math.abs(pdVolume(t) - pdVolume(t - 60)) * 26);
    const ySurf = lv <= .001 ? 82 : lv >= .999 ? -90 : pdSurfaceY(lv);
    const half = Math.sqrt(Math.max(0, 1 - (ySurf / 72) ** 2));
    const amp = half * (1.2 + 2.2 * rate);
    const slope = -Math.tan(lean * (1 - pre) * D2R);
    const surface = (lift, p1, p2) => {
      let d = "M-80 90";
      for (let px = -80; px <= 80; px += 5) {
        const wv = amp * (Math.sin(px * .043 + t * .0046 + p1) + .45 * Math.sin(px * .081 - t * .0063 + p2));
        d += `L${px} ${(ySurf - lift + wv + px * slope).toFixed(2)}`;
      }
      return `${d}L80 90Z`;
    };
    pd.Fill.setAttribute("d", surface(0, 0, 0));
    pd.FillBack.setAttribute("d", surface(half * (3 + 2 * rate), 2.4, 1.3));

    // 眼睛：垂着看地 → 发现杯子 → 闭眼喝 → 睁大 → 回到首页的神态
    const gaze = {
      yaw: pdKey(t, [[0, -8], [1900, -8], [2400, 30], [2900, 24], [3300, 8], [5900, 8], [6900, 0], [8500, 0], [9000, -19.5], [9900, -19.5], [10600, -8]]),
      pitch: pdKey(t, [[0, -11], [1900, -11], [2350, -6], [3300, 13], [5900, 15], [6700, 4], [8500, 4], [9000, 14], [9900, 14], [10600, -11]]),
      roll: pdKey(t, [[0, 4], [1900, 4], [2350, -6], [3300, 0], [8500, 0], [9000, 18.5], [9900, 18.5], [10600, 4]]),
      wx: 1.06,
    };
    if (pre) for (const k in gaze) gaze[k] = lerp(gaze[k], pdHome[k], pre);
    const open = lerp(1, pdKey(t, [[0, .34], [700, .4], [1000, .12], [1250, .38], [1900, .34], [2200, 1], [9900, 1], [10600, .34]]), 1 - pre);
    const shut = pdKey(t, [[3150, 0], [3420, 1], [5900, 1], [6250, 0]]);
    const joy = pdKey(t, [[6960, 0], [7100, 1], [8600, 1], [8760, 0]]); // 笑眼
    const wide = pdKey(t, [[2150, 0], [2350, 1], [3100, 0]]);
    const lidY = lerp(LID_SHUT_Y, LID_OPEN_Y, open);
    const tilt = LID_TILT * Math.min(1, (1 - open) * 1.6);
    eyePoses(gaze).forEach((p, i) => {
      const s = i ? "R" : "L";
      const w = gaze.wx * lerp(1, 1.35, shut) * (1 + .06 * wide);
      const k = lerp(1, .25, shut) * (1 + .1 * wide) * Math.max(.05, 1 - 2 * joy);
      pd[`EyeMat${s}`].style.opacity = joy > .48 ? 0 : 1;
      pdJoy[i].style.opacity = joy > .48 ? 1 : 0;
      pdJoy[i].setAttribute("transform", `scale(1 ${Math.min(1, Math.max(0, joy * 2 - .9)).toFixed(3)})`);
      pd[`Eye${s}`].setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
      pd[`EyeMat${s}`].setAttribute("transform", `matrix(${(p.a * w).toFixed(4)} ${(p.b * w).toFixed(4)} ${(p.c * k).toFixed(4)} ${(p.d * k).toFixed(4)} 0 0)`);
      pd[`Lid${s}`].setAttribute("y", lidY.toFixed(2));
      pd[`Lid${s}`].setAttribute("transform", `rotate(${(i ? tilt : -tilt).toFixed(2)} 0 ${lidY.toFixed(2)})`);
    });

    // 汗珠
    const sw = (t - 350) / 1300;
    pd.Sweat.setAttribute("transform", `translate(194 ${(138 + 16 * sw * sw).toFixed(2)})`);
    pd.Sweat.style.opacity = sw <= 0 || sw >= 1 ? 0 : Math.min(1, sw * 6, (1 - sw) * 5);

    // 嘴：杯子靠近时张开，每咽一口收一下，放下杯子后合上消失
    const mouth = pdKey(t, [[2780, 0], [3120, 1], [5900, 1], [6200, 0]]);
    const MX = 10; // 两眼正下方（与喝水时的 yaw 8 对应）
    const MY = 20;
    pd.Mouth.setAttribute("transform", `translate(${MX} ${MY}) rotate(-3) scale(${(mouth * (1 - .1 * gulp)).toFixed(3)} ${(mouth * (1 - .38 * gulp)).toFixed(3)})`);
    pd.Mouth.style.opacity = mouth < .02 ? 0 : 1;

    // 喝完：三颗小爱心依次飘起
    [[178, 122, 7240, 1.25], [54, 130, 7460, 1], [196, 150, 7700, .9]].forEach(([hx, hy, t0, k], i) => {
      const q = (t - t0) / 1150;
      const on = q > 0 && q < 1;
      pdHearts[i].style.opacity = on ? Math.min(1, q * 6, (1 - q) * 2.6) : 0;
      if (on) pdHearts[i].setAttribute("transform", `translate(${(hx + 4 * Math.sin(q * 5)).toFixed(2)} ${(hy - 38 * (1 - (1 - q) ** 2)).toFixed(2)}) scale(${(k * Math.min(1, .4 + q * 4)).toFixed(3)})`);
    });

    // 水杯：以靠嘴的杯沿为轴。倾斜后水面始终水平，并贴着杯沿 —— 越仰，剩得越少
    // 从身后拿出来（先在身体后面，完全露出后再到身前），喝完原路收回
    // 喝的时候杯沿搭在下唇上，跟着身体一起仰
    const hold = pdKey(t, [[2620, 0], [3200, 1], [5900, 1], [6330, 0]]);
    const lr = lean * D2R;
    const lipX = x + (MX + 12) * Math.cos(lr) - (MY + 7) * Math.sin(lr);
    const lipY = y + (MX + 12) * Math.sin(lr) + (MY + 7) * Math.cos(lr);
    const cx = lerp(pdKey(t, [[1900, 92], [2500, 174], [6430, 174], [6950, 96]]), lipX, hold);
    const cy = lerp(pdKey(t, [[1900, 190], [2500, 206], [6430, 206], [6950, 190]]), lipY, hold);
    const behind = t < 2560 || t > 6380;
    if (behind !== pd.behind) {
      pd.behind = behind;
      pd.Body.parentNode.insertBefore(pd.Cup, behind ? pd.Body : null);
    }
    const tiltUp = pdKey(t, [[2800, 0], [3350, 28]]) + 36 * drunk;
    const ang = -tiltUp * (1 - pdKey(t, [[5920, 0], [6350, 1]]));
    const level = t < 5920 ? lerp(16, 1.5, Math.min(1, tiltUp / 28)) + 18 * drunk ** 4 : lerp(19.5, 62, pdKey(t, [[5920, 0], [6350, 1]]));
    const slosh = t < 3500 ? 2.4 : 1.6;
    pd.Cup.style.opacity = t > 1900 && t < 6950 ? 1 : 0;
    pd.Cup.setAttribute("transform", `translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${ang.toFixed(2)}) scale(.9)`);
    pd.Level.setAttribute("transform", `rotate(${(-ang).toFixed(2)})`);
    let w = "M-90 140";
    for (let px = -90; px <= 140; px += 6) w += `L${px} ${(level + slosh * Math.sin(px * .11 + t * .006)).toFixed(2)}`;
    pd.Surf.setAttribute("d", `${w}L140 140Z`);
    const mix = (p, q) => Math.round(lerp(p, q, lv));
    pdPaws.forEach((n) => n.setAttribute("fill", `rgb(${mix(111, 78)} ${mix(138, 184)} ${mix(155, 252)})`));
  }

  function pdFrame(now) {
    const el = now - pdStart - PD_IN;
    const pre = el < 0 ? 1 - smooth(Math.min(1, Math.max(0, 1 + el / PD_IN))) : 0;
    pdTitle.style.opacity = 1 - pre;
    pdPose(el < 0 ? 0 : el % PD_LOOP, pre);
    pdRAF = requestAnimationFrame(pdFrame);
  }

  function syncPetDrink(on) {
    cancelAnimationFrame(pdRAF);
    pdRAF = 0;
    if (!on) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return pdPose(4400);
    pdStart = performance.now();
    pdHome = { ...gazeCurrent }; // 从首页此刻的视线接过来
    pdTitle.style.opacity = 0;
    pdPose(0, 1);
    pdRAF = requestAnimationFrame(pdFrame);
  }

  function replayRemindAnim() {
    syncPetDrink(S.remindAnim === "pet");
    const ra = remindScene.querySelector(`.ra-${S.remindAnim}`);
    if (!ra) return;
    ra.getAnimations({ subtree: true }).forEach((a) => {
      try { a.currentTime = 0; } catch (e) {}
    });
  }

  let prevOverlayId = null;
  let prevCharging = false;

  function renderOverlays() {
    const ov = activeOverlay();
    if (ov === "remind" && prevOverlayId !== "remind") replayRemindAnim();
    if (ov !== "remind" && prevOverlayId === "remind") syncPetDrink(false);
    prevOverlayId = ov;
    const wasCharge = ovCharge.classList.contains("show");
    ovSleep.classList.toggle("show", ov === "sleep");
    ovLock.classList.toggle("show", ov === "lock");
    ovLowBat.classList.toggle("show", ov === "lowbat");
    ovShutdown.classList.toggle("show", ov === "shutdown");
    ovShutdown.classList.toggle("off", S.shutdown === "off");
    shutdownPct.innerHTML = `${S.battery}<span>%</span>`;
    lowBatPct.innerHTML = `${S.battery}<span>%</span>`;
    ovUvAdjust.classList.toggle("show", ov === "uvadj");
    ovCharge.classList.toggle("show", ov === "charge");
    ovCharge.classList.toggle("low", S.battery < LOW_BATTERY);
    ovPower.classList.toggle("show", ov === "unpowered");
    ovLidWarn.classList.toggle("show", ov === "lidwarn");
    ovRemind.classList.toggle("show", ov === "remind");
    ovHot.classList.toggle("show", ov === "hot");

    // 每次插电（进入充电覆盖态）都把边缘从 0 跑到当前电量；退出时收起
    if (ov === "charge" && !wasCharge) startChargeSweep();
    else if (ov !== "charge" && wasCharge) stopChargeSweep();

    // 拔出电源：弹出当前电量约 1.6 秒（低电量时为红色）
    if (prevCharging && !S.charging && !S.sleeping && !S.locked && !S.shutdown) {
      showHud("battery", `${S.battery}%`, S.battery < LOW_BATTERY ? "red" : "default", 1600);
    }
    prevCharging = S.charging;

    // 设计稿：锁屏/息屏不显示状态栏；其余覆盖态保留时钟与连接点，但不显示页码点
    statusBar.classList.toggle("on-lowbat", ov === "lowbat");
    // 未连接电源页：不显示时间，连接点和电量仍在右上角
    statusBar.classList.toggle("no-time", ov === "unpowered");
    renderChrome(ov);
    renderEdge();

    btnCharge.classList.toggle("active", S.charging);
    btnPower.classList.toggle("active", S.unpowered);
    btnSleep.classList.toggle("active", S.sleeping);
    btnRemind.classList.toggle("active", S.reminding);
  }

  function wake() {
    S.sleeping = false;
    S.locked = false;
    S.unpowered = false;
    S.uvAdjustOpen = false;
    if (S.battery < LOW_BATTERY) S.lowBatAck = true;
    S.unlockStep = 0;
    resetLockVisual();
    renderLid();
    renderOverlays();
    resetIdleTimer();
  }

  function completeUnlock() {
    S.sleeping = false;
    S.locked = false;
    S.unlockStep = 0;
    resetLockVisual();
    // 杯盖未盖好时开锁先提示杯盖页，否则直接进首页
    setPage(lidPrompt() ? 0 : 1);
    gazeAt(1, 1700); // 解锁后先看向正前方
    renderLid();
    renderOverlays();
    resetIdleTimer();
  }

  /* ---------------------- 核心手势处理（轻触 / 滑动 / 长按） ---------------------- */
  function onTap() {
    if (S.shutdown) return; // 已关机 / 即将关机：触摸无响应，只能接电源
    const ov = activeOverlay();
    // 息屏或锁定时：点击不会直接解锁，只点亮锁定引导界面
    if (ov === "sleep") {
      wakeToHome();
      return;
    }
    if (isPeeking()) {
      askUnlock();
      return;
    }
    if (ov === "lock") {
      resetIdleTimer();
      return;
    }
    if (ov === "lowbat") {
      S.lowBatAck = true;
      renderOverlays();
      resetIdleTimer();
      return;
    }
    if (ov === "uvadj") {
      startUvFromAdjust();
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
    if (ov === "lidwarn") {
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
      // 未盖好提示页：轻触返回首页
      setPage(1);
      return;
    } else if (S.page === 1) {
      petHome(); // 入户页：轻拍宠物，冒爱心
    } else if (S.page === 2) {
      // 水温页直接看大数字即可，无需弹小提示条
    } else if (S.page === 3) {
      logSip(250);
    } else if (S.page === 4) {
      showHud("uv", S.uvRunning ? "长按关闭" : "长按开启", "violet", 1300);
    }
  }

  function onSwipe(dir) {
    if (S.shutdown) return; // 已关机 / 即将关机：触摸无响应，只能接电源
    // dir: +1 向左滑(下一页)，-1 向右滑(上一页 / 右滑解锁)
    const ov = activeOverlay();
    if (ov === "sleep") {
      wakeToHome();
      return;
    }
    if (isPeeking()) {
      askUnlock();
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
    if (ov === "lowbat") {
      S.lowBatAck = true;
      renderOverlays();
      resetIdleTimer();
      return;
    }
    if (ov === "uvadj") {
      // 右滑增加 10s，左滑减少 10s
      adjustUv(dir === -1 ? UV_STEP : -UV_STEP);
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
    if (ov === "lidwarn") {
      resetIdleTimer();
      return;
    }
    setPage(S.page + dir);
  }

  function onDoubleTap() {
    if (S.shutdown) return; // 已关机 / 即将关机：触摸无响应，只能接电源
    const ov = activeOverlay();
    if (S.sleeping || S.locked) {
      onTap();
      return;
    }
    if (ov === "lidwarn") {
      resetIdleTimer();
      return;
    }
    if (ov === "uvadj") {
      S.uvAdjustOpen = false;
      renderOverlays();
      resetIdleTimer();
      return;
    }
    if (ov) {
      S.charging = false;
      S.unpowered = false;
      S.reminding = false;
      if (ov === "hot") S.hotDismissed = true;
      if (ov === "lowbat") S.lowBatAck = true;
      renderOverlays();
      setPage(1);
      return;
    }
    // 已在入户页则双击息屏上锁；其他页则一键回到入户页
    if (S.page === 1) {
      enterSleep();
    } else {
      setPage(1);
    }
  }

  function onTripleTap() {
    if (S.shutdown) return; // 已关机 / 即将关机：触摸无响应，只能接电源
    const ov = activeOverlay();
    if (S.sleeping || S.locked || ov === "lidwarn") return;
    enterSleep();
  }

  function onHoldComplete(doneMode) {
    // 若在息屏或锁定态（第一步），长按 1s 完成 → 进入等待右滑态
    if (S.sleeping || S.locked) {
      S.sleeping = false;
      S.locked = true;
      S.unlockStep = 1;
      ovLock.classList.remove("holding");
      ovLock.style.setProperty("--p", "1");
      ovLock.classList.add("ready");
      renderOverlays();
      resetIdleTimer();
      return;
    }

    if (activeOverlay() === "lowbat") {
      S.lowBatAck = true;
      renderOverlays();
      resetIdleTimer();
      return;
    }

    if (doneMode === "lid") {
      toggleLidLock();
      resetIdleTimer();
      return;
    }

    // 时长调整页（Figma 37:297「长按关闭」）：长按退出，不开启
    if (S.uvAdjustOpen) {
      S.uvAdjustOpen = false;
      renderOverlays();
      renderUV();
      resetIdleTimer();
      return;
    }

    if (S.charging) S.charging = false;
    if (S.unpowered) S.unpowered = false;
    if (S.reminding) S.reminding = false;
    renderOverlays();

    if (S.page !== 4) {
      setPage(4);
    }
    if (S.uvRunning) {
      toggleUV();
    } else {
      openUvAdjust();
    }
  }

  /* ---------------------- 无显示极细触摸条手势（单击 / 连点 / 长按 / 左右滑） ---------------------- */
  const LOCK_HOLD_MS = 1000; // 两步解锁第一步：长按 1s（watchOS 水中锁定蓄能）
  const UV_HOLD_MS = 1000;   // UV 杀菌长按 1s
  const LID_HOLD_MS = 1000;  // 杯盖页长按 1s：锁定 / 开锁杯盖
  const MULTI_TAP_MS = 230;
  const TAP_MAX_MS = 300;    // 超过这个按压时长就视为“长按未完成”，松手只留在当前页
  let holdRAF = null;
  let holdStart = 0;
  let holdDone = false;
  let holdMode = null; // "lock" | "lid" | "uv"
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
    if (S.shutdown) return; // 已关机 / 即将关机：触摸无响应，只能接电源
    // 若已经处于等待右滑态，不再启动长按蓄力
    if (S.locked && S.unlockStep === 1) return;
    if (activeOverlay() === "lidwarn") return;
    // 任何上一次没清干净的蓄力循环，先取消，避免旧计时提前触发
    if (holdRAF) {
      cancelAnimationFrame(holdRAF);
      holdRAF = null;
    }
    if (activeOverlay() === "lowbat") return;

    holdStart = performance.now();
    holdDone = false;

    if (S.sleeping) {
      // 息屏时这一下只用来亮屏，松手后再操作才算数
      wakeToHome();
      holdDone = true;
      return;
    }

    if (S.locked) {
      holdMode = "lock";
      // 亮屏后按住：立刻转到锁屏，沿屏幕边缘展示 1s 蓄力
      if (S.peek) askUnlock();
      ovLock.classList.add("holding");
    } else {
      if (S.page === 0 && activeOverlay() === null) {
        holdMode = "lid";
        vLid.classList.add("holding");
        setLidHoldReveal(0);
      } else {
        holdMode = "uv";
        uvStage.classList.add("holding");
      }
    }

    const duration = holdMode === "lock" ? LOCK_HOLD_MS : holdMode === "lid" ? LID_HOLD_MS : UV_HOLD_MS;

    function step(now) {
      const raw = Math.min(1, (now - holdStart) / duration);
      // 柔和缓动蓄能曲线，前慢后稳，更有 watchOS 的克制阻尼感
      const p = 1 - Math.pow(1 - raw, 1.45);

      if (holdMode === "lock") {
        ovLock.style.setProperty("--p", p.toFixed(4));
        holdEdge("blue", raw);
      } else if (holdMode === "lid") {
        setLidHoldReveal(p);
      } else if (activeOverlay() === null && !S.uvRunning) {
        holdEdge("violet", raw); // 任何页面长按都是去开 UV
      }

      if (raw >= 1) {
        holdDone = true;
        const doneMode = holdMode;
        stopHold(false);
        onHoldComplete(doneMode);
        return;
      }
      holdRAF = requestAnimationFrame(step);
    }
    holdRAF = requestAnimationFrame(step);
  }

  function stopHold(restoreVisual = true) {
    cancelAnimationFrame(holdRAF);
    holdRAF = null;
    const wasLid = holdMode === "lid";
    edgeHold = null;
    ovLock.classList.remove("holding");
    uvStage.classList.remove("holding");
    vLid.classList.remove("holding");
    if (restoreVisual) {
      if (holdMode === "lock" && S.unlockStep === 0) {
        ovLock.style.setProperty("--p", "0");
      } else if (S.page === 4 && !S.uvRunning) {
        renderUV();
      }
    }
    holdMode = null;
    if (wasLid && restoreVisual) renderLid();
    renderEdge();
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
        if (activeOverlay() === null && !S.locked) pager.classList.add("dragging");
      }
      if (swiped && activeOverlay() === null && !S.locked) {
        let offset = dx;
        if ((S.page === firstPage() && dx > 0) || (S.page === 4 && dx < 0)) {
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
  lidSegBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      // 只改杯盖状态，不唤醒屏幕：下次开锁时才提示
      setLidState(btn.dataset.lid);
      resetIdleTimer();
    });
  });

  // 已盖好时的锁定 / 开锁：点亮屏幕并全屏提示约 1 秒
  lidLockSegBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const want = btn.dataset.locked === "1";
      if (S.sleeping || S.locked) wake();
      if (S.lidLocked !== want) toggleLidLock();
      else showHud(want ? "lock" : "lockOpen", want ? "已锁定" : "已开锁", want ? "green" : "red", 1000);
      resetIdleTimer();
    });
  });

  tempSlider.addEventListener("input", (e) => setTemp(Number(e.target.value)));

  tempPresets.forEach((btn) => {
    btn.addEventListener("click", () => {
      wake();
      S.charging = false;
      S.reminding = false;
      setTemp(Number(btn.dataset.temp));
      if (S.temp < 75) setPage(2);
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
    setPage(3);
    logSip(250);
  });

  btnRemind.addEventListener("click", () => {
    S.sleeping = false;
    S.locked = false;
    S.unlockStep = 0;
    S.uvAdjustOpen = false;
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
      S.uvAdjustOpen = false;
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
    // 关机后接上电源：直接进入充电态
    if (S.shutdown) {
      clearTimeout(shutdownTimer);
      S.shutdown = null;
      S.charging = false;
      S.lowBatAck = true; // 插电后直接看充电进度，不再先弹低电量页
    }
    S.sleeping = false;
    S.reminding = false;
    S.uvAdjustOpen = false;
    S.peek = true; // 锁着也能直接看到充电进度
    S.charging = !S.charging;
    renderOverlays();
    resetIdleTimer();
  });

  btnFull.addEventListener("click", () => {
    clearTimeout(shutdownTimer);
    S.shutdown = null;
    // 充电完成反馈：设计稿「反馈-充电完成」= 绿色对勾 + 100%
    S.sleeping = false;
    S.locked = false;
    S.unlockStep = 0;
    resetLockVisual();
    S.reminding = false;
    S.unpowered = false;
    S.battery = 100;
    S.charging = true;
    S.lowBatAck = false;
    S.uvAdjustOpen = false;
    renderBattery();
    renderOverlays();
    showHud("check", "100%", "green", 1600);
    resetIdleTimer();
  });

  btnSleep.addEventListener("click", () => {
    if (S.sleeping) wakeToHome();
    else enterSleep();
  });

  // 低电关机：电量降到保护线 → 「即将关机」3 秒 → 黑屏关机
  let shutdownTimer = null;
  const SHUTDOWN_WARN_MS = 3000;
  btnShutdown.addEventListener("click", () => {
    clearTimeout(shutdownTimer);
    clearTimeout(idleTimer);
    if (S.uvRunning) {
      clearInterval(S.uvTimer);
      S.uvRunning = false;
      renderUV();
    }
    S.battery = 1;
    S.charging = false;
    prevCharging = false;
    S.sleeping = false;
    S.locked = false;
    S.unlockStep = 0;
    resetLockVisual();
    S.reminding = false;
    S.unpowered = false;
    S.uvAdjustOpen = false;
    S.shutdown = "warn";
    hudFlash.classList.remove("show");
    renderBattery();
    renderOverlays();
    shutdownTimer = setTimeout(() => {
      S.shutdown = "off";
      renderOverlays();
    }, SHUTDOWN_WARN_MS);
  });

  btnLowBat.addEventListener("click", () => {
    S.battery = 15;
    S.lowBatAck = false;
    S.uvAdjustOpen = false;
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
    clearTimeout(shutdownTimer);
    S.shutdown = null;
    S.lid = "closed";
    S.lidLocked = false;
    S.uvRunning = false;
    S.uvDone = false;
    S.uvLeft = 60;
    S.uvTotal = 60;
    S.uvAdjust = 60;
    S.uvAdjustOpen = false;
    S.sleeping = false;
    S.locked = false;
    S.unlockStep = 0;
    S.charging = false;
    S.unpowered = false;
    S.reminding = false;
    S.lowBatAck = false;
    resetLockVisual();

    setTemp(45);
    renderLid();
    renderHydration(false);
    renderUV();
    renderBattery();
    prevCharging = false;
    renderOverlays();
    renderLidPrompt();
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
    S.uvAdjustOpen = false;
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

  /* ---------------------- 顶部软件时钟（设计稿 09:41 起走时） ---------------------- */
  const CLOCK_START_MIN = 9 * 60 + 41;
  const clockBase = Date.now();

  function renderClock() {
    const elapsedMin = Math.floor((Date.now() - clockBase) / 60000);
    const total = (CLOCK_START_MIN + elapsedMin) % (24 * 60);
    const hh = String(Math.floor(total / 60)).padStart(2, "0");
    const mm = String(total % 60).padStart(2, "0");
    sbTime.textContent = `${hh} : ${mm}`;
  }

  function startClock() {
    renderClock();
    setInterval(renderClock, 1000);
  }

  /* ---------------------- 初始化 ---------------------- */
  startClock();
  setTemp(S.temp);
  buildLidRays();
  renderLid();
  renderHydration(false);
  renderUV();
  renderBattery();
  renderRemindAnim();
  renderOverlays();
  renderLidPrompt();
  setPage(0);
  setMode("focus");
  startGaze();

  /* ---------------------- 总览页：把屏幕定格在指定界面 ---------------------- */
  if (EMBED_SCREEN !== null) {
    const hold = (...args) => { showHud(...args); clearTimeout(hudTimer); };
    const lock = (cls, progress) => {
      S.locked = true;
      S.unlockStep = cls === "ready" ? 1 : 0;
      if (progress) edgeHold = { key: "hold", tone: "blue", p: progress };
      renderOverlays();
      if (cls) ovLock.classList.add(cls);
    };
    const temp = (t) => { S.hotDismissed = true; setTemp(t); S.hotDismissed = true; renderOverlays(); setPage(2); };
    const battery = (pct, ack) => { S.battery = pct; S.lowBatAck = ack; renderBattery(); renderOverlays(); };
    const remind = (anim) => {
      S.remindAnim = anim;
      S.reminding = true;
      renderRemindAnim();
      renderOverlays();
      if (anim === "suction") setInterval(replayRemindAnim, 7000); // 这款只播一遍，总览里循环看
    };
    const uv = (patch) => { Object.assign(S, patch); renderUV(); setPage(4); };
    const SCREENS = {
      "lock": () => lock("", 0),
      "lock-hold": () => lock("holding", .55),
      "lock-swipe": () => lock("ready", 1),
      "home": () => setPage(1),
      "edge-locked": () => { S.lidLocked = true; renderLid(); setPage(1); },
      "edge-open": () => setPage(1),
      "edge-locked-uv": () => { S.lidLocked = true; renderLid(); uv({ uvRunning: true, uvLeft: 24 }); setPage(1); },
      "edge-open-uv": () => { uv({ uvRunning: true, uvLeft: 24 }); setPage(1); },
      "home-low": () => { battery(15, true); setPage(1); },
      "lid": () => { S.lid = "loose"; renderLid(); renderLidPrompt(); setPage(0); },
      "temp-45": () => temp(45),
      "temp-8": () => temp(8),
      "temp-66": () => temp(66),
      "temp-88": () => temp(88),
      "hydro": () => setPage(3),
      "uv-off": () => uv({}),
      "uv-hold": () => { uv({}); edgeHold = { key: "hold", tone: "violet", p: .48 }; renderEdge(); },
      "uv-on": () => uv({ uvRunning: true, uvLeft: 24 }),
      "uv-done": () => uv({ uvDone: true, uvLeft: 0 }),
      "uv-adjust": () => openUvAdjust(),
      "hot": () => setTemp(88),
      "lid-warn": () => { ovLidWarn.classList.add("show"); statusBar.style.opacity = "0"; edgeRing.dataset.mode = "off"; },
      "power": () => { S.unpowered = true; renderOverlays(); },
      "charge": () => { S.charging = true; renderOverlays(); },
      "charge-full": () => { S.charging = true; battery(100, false); },
      "charge-low": () => { S.charging = true; battery(15, true); },
      "low": () => battery(15, false),
      "shutdown": () => { S.shutdown = "warn"; battery(1, false); },
      "hud-sip": () => hold("drop", "+250", "cyan"),
      "hud-full": () => hold("check", "100%", "green"),
      "hud-uv-on": () => hold("uvTurnOn", "UV · 打开", "violet"),
      "hud-uv-off": () => hold("uvTurnOff", "UV · 关闭", "violet"),
      "hud-uv-done": () => hold("uvDone", "UV 已完成", "green"),
      "hud-locked": () => { S.lidLocked = true; renderLid(); hold("lock", "已锁定", "green"); },
      "hud-unlocked": () => hold("lockOpen", "已开锁", "red"),
      "remind": () => remind("pet"),
      "remind-water": () => remind("suction"), // 旧版水面，保留备用
    };
    document.body.prepend(oledFrame);
    setPage(1);
    (SCREENS[EMBED_SCREEN] || SCREENS.home)();
  }

})();
