/* ============================================================
   Smart Lid — Apple 风格极简交互逻辑
   原则：无锁屏门槛 · 一瞥即得 · 防误触按需触发 · 环境态自动接管
   ============================================================ */
(function () {
  "use strict";

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  // 演示初始的饮水记录，合计 1250ml，与 drankMl 一致
  const demoSipLog = () => [["08:20", 200], ["08:02", 240], ["07:45", 120], ["07:30", 180], ["07:12", 300], ["06:50", 210]];
  const LOW_BATTERY = 20;           // 低于此电量：连接点 / 充电页的边缘、闪电和电量转红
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
  const glanceNum = $("#glanceNum");
  const glanceWater = $("#glanceWater");

  // 饮水页
  const hydroRingBox = $("#hydroRingBox");
  const hydroLog = $("#hydroLog");
  const hydroLiters = $("#hydroLiters");
  const hydroPct = $("#hydroPct");

  // UV 页
  const uvStage = $("#uvStage");
  const uvSec = $("#uvSec");
  const uvStatus = $("#uvStatus");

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
  const batPct = $("#batPct");
  const viewBat = $("#viewBat");
  const chargeEdgePath = $("#chargeEdgePath");
  const chargePager = $("#chargePager");
  const chargeViews = $$(".cv", chargePager);
  const chargeDots = $$("#chargeDots i");
  const chargeSeg = $("#chargeSeg");
  const chargeSegBtns = $$("#chargeSeg button");
  const cvBt = $("#cvBt");
  const btTitle = $("#btTitle");
  const btStatus = $("#btStatus");
  const cvFind = $("#cvFind");
  const cvWipe = $("#cvWipe");
  const wipeTitle = $("#wipeTitle");
  const wipeStatus = $("#wipeStatus");
  const findTitle = $("#findTitle");
  const findStatus = $("#findStatus");
  const ovRemind = $("#ovRemind");
  const remindScene = $("#remindScene");
  const ovSleep = $("#ovSleep");
  const ovLock = $("#ovLock");
  const lockCircle = $("#lockCircle");
  const lockAnim = $("#lockAnim");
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
  const btnWireless = $("#btnWireless");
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
    sipLog: demoSipLog(), // 饮水记录 [时间, ml]，最新的在最前
    battery: 84,

    // UV 状态
    uvRunning: false,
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
    dead: false,       // 完全锁死：在「右滑解锁」那一步反着向左滑（隐藏手势，界面上不提示）
    unlocking: false,  // 锁死后的解锁动画正在播，期间触摸无响应
    charging: false,
    wireless: false,   // 充电方式：无线充电时杯子倒扣，屏幕内容旋转 180°
    chargePage: 0,     // 充电时的页面 0:充电 1:蓝牙 2:防丢 3:SN 码 4:恢复出厂设置
    wipe: "idle",      // 恢复出厂设置：idle 等长按 | ask 等向左滑动确认
    bluetooth: false,  // 蓝牙是否开启
    finder: false,     // 防丢是否开启
    unpowered: false,
    reminding: false,
    remindAnim: "pet", // pet | suction | fill | drip | pulse
    lowBatAck: false,
    shutdown: null,       // null | "warn"（即将关机提示）| "off"（已关机黑屏）     // 低电提示是否已被用户确认收起
  };

  /* ---------------------- 全屏居中大图标瞬时反馈 HUD ---------------------- */
  // UV 打开 / 关闭（Figma 17:123、3:1496，66×66 @1x）：打开 = 太阳原地转；关闭 = 转着被斜线切停（连切 3 次）。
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

  // UV 已完成：太阳转着慢慢停下 → 光芒和圆环收拢 → 画出对勾 → 出现文字。动画在 style.css 的 .uvd-*
  // 静止状态就是对勾；太阳按 66 / 48 放大，和「UV 打开」的太阳同大
  function uvDoneIcon() {
    const rays = Array.from({ length: 8 }, (_, i) =>
      `<line x1="26" y1="9.967" x2="26" y2="4.767" transform="rotate(${i * 45} 26 26)"/>`).join("");
    return `<svg class="uvd" viewBox="0 0 52 52" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <g transform="translate(26 26) scale(1.375) translate(-26 -26)" stroke-width="4.333">
        <g class="uvd-spin"><g class="uvd-rays">${rays}</g></g>
        <circle class="uvd-core" cx="26" cy="26" r="8.233"/>
      </g>
      <path class="uvd-check" pathLength="1" transform="scale(2.1667)" stroke-width="2.6" d="M4.5 13l4.5 4.5L19.5 7"/>
    </svg>`;
  }

  // 反馈页的锁：锁身不动，锁梁单独一件。锁梁全长 24.71，开锁图标 = 右端少画 5.62（设计稿「已开锁」的断口）
  // 左腿往锁身里多画 3，锁梁抬起时才不会和锁身脱开；锁身以内的部分裁掉
  function hudLockIcon(open) {
    return `<svg class="lk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <clipPath id="lkClip"><rect x="0" y="-8" width="24" height="18"/></clipPath>
      <g class="lk-all">
        <g clip-path="url(#lkClip)"><path class="lk-bar" stroke-dasharray="24.71 50" stroke-dashoffset="${open ? 5.62 : 0}" d="M7 13V7a5 5 0 0 1 10 0v3"/></g>
        <rect x="3" y="10" width="18" height="12" rx="2"/>
        <circle cx="12" cy="16" r="2.1" fill="currentColor" stroke="none"/>
      </g>
    </svg>`;
  }

  const HUD_ICONS = {
    uv: uvToggleIcon("still"),
    uvTurnOn: uvToggleIcon("on"),
    uvTurnOff: uvToggleIcon("off"),
    check: `<svg class="uvd" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path class="uvd-check" pathLength="1" d="M4.5 13l4.5 4.5L19.5 7"/></svg>`,
    uvDone: uvDoneIcon(),
    bell: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`,
    bellOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M3 3l18 18"/></svg>`,
    lid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 11h15v6.5a3 3 0 0 1-3 3h-9a3 3 0 0 1-3-3V11Z"/><path d="M3.5 11V9.2a1.7 1.7 0 0 1 1.7-1.7h13.6a1.7 1.7 0 0 1 1.7 1.7V11"/><path d="M12 7.5V11"/></svg>`,
    lock: hudLockIcon(false),
    lockOpen: hudLockIcon(true),
  };

  // 电池图标：内部电量条按当前电量填充
  function batteryIcon(pct) {
    const w = Math.max(1.2, (Math.max(0, Math.min(100, pct)) / 100) * 13.6);
    return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="7.5" width="17" height="9" rx="2.4"/><path d="M21.5 10.6v2.8"/><rect x="4.2" y="9.2" width="${w.toFixed(2)}" height="5.6" rx="1.2" fill="currentColor" stroke="none"/></svg>`;
  }

  let hudTimer = null;
  const HOT_MS = 3000; // 温度高提示：弹 3 秒自己收起，回到原来的页面（首页就是红色冒汗的杯宠）
  let hotTimer = null;
  const FREE_MS = 1900; // 锁死后的解锁动画，必须播完才进首页（和 style.css 的 .ov-lock.freeing 对应）
  let freeTimer = null;
  const LOCK_FIRST_MS = 3800; // 先锁好杯盖：锁 1.9 秒闪一次，闪两次
  const CHECK_HUD_MS = 4000; // 充电完成：对勾连画三遍约 2.9 秒，再停 1 秒
  const LOCK_HUD_MS = 1900; // 已锁定 / 已开锁：动作约 0.9 秒做完，再停 1 秒
  function showHud(iconKey, text, tone = "default", duration = 900) {
    hudIcon.innerHTML = iconKey === "battery" ? batteryIcon(S.battery) : (HUD_ICONS[iconKey] || "");
    hudText.textContent = text;
    if (iconKey === "check") hudText.innerHTML = text.replace("%", "<small>%</small>"); // 充电完成：小百分号，和充电页一致
    hudText.classList.toggle("num", /^[+\d%]+$/.test(text));
    hudFlash.dataset.tone = tone;
    hudFlash.dataset.icon = iconKey;
    hudFlash.classList.toggle("flipped", S.charging && S.wireless); // 无线充电中弹出的反馈也要倒过来
    hudFlash.classList.add("show");
    clearTimeout(hudTimer);
    hudTimer = setTimeout(() => {
      hudFlash.classList.remove("show");
      renderEdge();
    }, duration);
    renderEdge();
  }

  // 最近 n 次饮水记录（今日饮水页）
  const sipRows = (n) => S.sipLog.slice(0, n).map(([time, ml]) =>
    `<span class="sip-row"><i>${time}</i><em>${ml}<small>ml</small></em></span>`).join("");

  /* ---------------------- 屏幕边缘的圆环 ---------------------- */
  // 原来各页中间的大圆环都画在屏幕边缘，和充电同一条路径：
  // 五色含义：蓝 = 今日饮水进度（饮水页），红 = 未锁，绿 = 锁好，紫 = UV，黄 = 充电（画在充电页里）
  //   首页 / 水温：只显示锁和 UV。锁好 = 绿边，未锁或没盖好 = 红边；UV 运行时绿、紫每 5 秒切换一次
  //   UV 只有杯盖锁好才能启动；开锁或开盖会立刻关掉 UV
  //   饮水：今日进度；UV：蓄力与倒计时；长按解锁、未盖好页保留原来屏幕中间的圆环，不带边
  // 全屏通知不带边，只有「UV 已完成」配一圈紫边。
  let edgeHold = null; // 长按蓄力中：{ tone, p }
  let edgeKey = "";    // 当前画的是哪一种进度
  // 饮水灯环上一次画到的进度。切页、唤醒、解锁、其他状态退出时直接画到当前值；
  // 只有喝水量增加时才从这里往前补一段，补完就不再动
  let hydroShown = null;

  function hydroProgress() {
    return Math.min(1, S.drankMl / S.goalMl);
  }

  // 轻点不闪进度：按住 0.18 秒后边缘才开始走，满 1 秒正好走完一圈
  function holdEdge(tone, raw) {
    const r = (raw - .18) / .82;
    edgeHold = r <= 0 ? null : { key: "hold", tone, p: 1 - Math.pow(1 - r, 1.45) };
    renderEdge();
  }

  // 盖好并锁上才算锁好；只有锁好时 UV 才能启动
  function lidSecured() {
    return S.lid === "closed" && S.lidLocked;
  }

  function edgeState() {
    if (hudFlash.classList.contains("show")) {
      // 通知里只有「UV 已完成」带一圈紫边
      return hudFlash.dataset.icon === "uvDone" ? { key: "done", tone: "violet", p: 1 } : "hud";
    }
    if (edgeHold) return edgeHold;
    const ov = activeOverlay();
    if (ov === "uvadj") return "uv";
    if (ov !== null) return "off";
    if (S.page === 0) return "off"; // 未盖好页保留原来的圆环，不带边
    const hydro = { key: "hydro", tone: "blue", p: hydroProgress() };
    if (S.page === 3) return hydro;
    if (S.page === 4) {
      if (!S.uvRunning) return { key: "uv-idle", tone: "violet", p: 0 };
      return "uv"; // 运行中整圈紫边，剩余时间看中间的数字
    }
    if (S.page === 5) return { key: "battery", tone: S.battery < LOW_BATTERY ? "red" : "yellow", p: S.battery / 100 };
    // 首页 / 水温：只显示锁和 UV。UV 只有锁好才能运行，所以运行时一定是绿、紫轮流
    return S.uvRunning ? "both" : "lid";
  }

  function renderEdge() {
    const st = edgeState();
    edgeRing.dataset.lid = lidSecured() ? "locked" : "open";
    if (typeof st === "string") {
      edgeRing.dataset.mode = st === "hud" ? "off" : st;
      if (st !== "hud") { // 通知只是盖住，收起后进度接着走
        edgeKey = "";
        hydroShown = hydroProgress(); // 喝水时灯环正显示别的状态：不留到以后再补播
      }
      return;
    }
    edgeRing.dataset.mode = "run";
    edgeRun.dataset.tone = st.tone;
    edgeRun.classList.toggle("empty", st.p <= 0);
    const draw = (p) => { edgeRunLine.style.strokeDashoffset = (100 - p * 100).toFixed(2); };
    const entering = st.key !== edgeKey;
    edgeKey = st.key;
    if (entering) edgeRun.classList.remove("grow", "ticking");

    if (st.key === "hydro") {
      const from = hydroShown === null ? st.p : hydroShown;
      if (st.p > from) {
        // 喝水量增加：先停在旧终点，再顺时针补上新增的一段；补得越多走得越久
        edgeRun.classList.remove("grow");
        draw(from);
        edgeRun.style.setProperty("--grow", `${Math.round(900 + (st.p - from) * 1600)}ms`);
        void edgeRunLine.getBoundingClientRect();
        edgeRun.classList.add("grow");
      } else if (st.p < from) {
        edgeRun.classList.remove("grow"); // 重置演示：直接回到当前值
      }
      hydroShown = st.p;
    } else if (st.key === "battery") {
      // 和插电时一样：进来先从 12 点跑到当前电量
      if (entering) {
        draw(0);
        edgeRun.style.setProperty("--grow", `${CHARGE_SWEEP_MS}ms`);
        void edgeRunLine.getBoundingClientRect();
        edgeRun.classList.add("grow");
      }
      hydroShown = hydroProgress();
    } else {
      if (!entering && st.motion) edgeRun.classList.add(st.motion);
      if (st.key !== "done") hydroShown = hydroProgress();
    }
    draw(st.p);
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
    if (state !== "closed") {
      S.lidLocked = false; // 打开盖子就等于开锁
      stopUvForLid();
    }
    renderLid();
    renderLidPrompt();
    if (state !== "loose" && S.page === 0) setPage(1);
    if (announce && state !== "loose") showHud("lid", LID_META[state].label, LID_META[state].tone, 1000);
    renderOverlays();
    return true;
  }

  // 开锁或开盖：UV 立刻停下，不再单独弹「UV 关闭」
  function stopUvForLid() {
    if (!S.uvRunning) return;
    clearInterval(S.uvTimer);
    S.uvRunning = false;
    S.uvLeft = 60;
    S.uvTotal = 60;
    S.uvAdjustOpen = false;
    renderUV();
  }

  function toggleLidLock() {
    S.lidLocked = !S.lidLocked;
    if (!S.lidLocked) stopUvForLid();
    renderLid();
    renderUV();
    if (S.lidLocked) {
      showHud("lock", "已锁定", "green", LOCK_HUD_MS);
    } else {
      showHud("lockOpen", "已开锁", "red", LOCK_HUD_MS);
    }
  }

  /* ---------------------- 入户页：宠物情绪 + 水温 ---------------------- */
  let petTimer = null;
  const MOOD_LABEL = { happy: "好奇", cold: "怕冷", hot: "冒汗", sleepy: "困倦" };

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

  /* ---------------------- 杯宠造型 ---------------------- */
  // 颜色不能手动选，只跟水温走：见 style.css「杯宠配色」，分档见 getThermalInfo
  const PET_LOOKS = [["圆球"], ["小猫", "cat"], ["小狗", "dog"]]; // 第一个是默认
  const petSwatches = $("#petSwatches");
  const petShapeVal = $("#petShapeVal");

  let petShape;

  function pickPetLook(index) {
    const [name, shape] = PET_LOOKS[index];
    petShape = shape;
    petStage.dataset.shape = shape || "ball";
    setPetShape(shape);
    renderEyes(gazeCurrent);
    petShapeVal.textContent = name;
    [...petSwatches.children].forEach((btn, i) => btn.setAttribute("aria-pressed", String(i === index)));
  }

  // 造型按钮上的小图：耳朵 / 鼻子的简化版
  // 右耳轮廓，原点 = 头的中心，身体半径 72
  const CAT_EAR = "M12 -65L37 -91Q45 -98.5 49.5 -89L60.5 -38L30 -40Z";
  const CAT_EAR_IN = "M29 -68L40.5 -81Q44 -85 46 -80L53 -56Z";
  const DOG_EAR = "M40 -60C52 -73 71 -64 81 -44C91 -23 92 3 81 11C69 18 60 5 57 -12C54 -31 47 -46 40 -60Z";

  const PET_ICON = {
    cat: { back: () => [-1, 1].map((k) => `<path transform="translate(16 18) scale(${k * .175} .175)" d="${CAT_EAR}" style="fill:var(--pet-${k < 0 ? "a" : "b"})"/><path transform="translate(16 18) scale(${k * .175} .175)" d="${CAT_EAR_IN}" class="pet-ear-in"/>`).join(""), front: () => "" },
    dog: { back: () => "", front: () => [1, -1].map((k) => `<path transform="translate(16 18) scale(${k * .175} .175)" d="${DOG_EAR}" class="pet-ear-dark"/>`).join("") },
  };

  PET_LOOKS.forEach(([name, shape], i) => {
    const icon = PET_ICON[shape];
    const btn = document.createElement("button");
    btn.type = "button";
    btn.title = name;
    btn.setAttribute("aria-label", name);
    btn.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true">
      <linearGradient id="petSw${i}"><stop class="pet-a"/><stop class="pet-b" offset="1"/></linearGradient>
      ${icon ? `${icon.back()}<circle cx="16" cy="18" r="12.6" fill="url(#petSw${i})"/>
      <rect x="11.2" y="14" width="2.6" height="5.4" rx="1.3"/><rect x="18.2" y="14" width="2.6" height="5.4" rx="1.3"/>${icon.front()}`
      : `<circle cx="16" cy="16" r="15" fill="url(#petSw${i})"/>
        <g fill="#000"><rect x="6.5" y="8.2" width="2.8" height="6.2" rx="1.4" transform="rotate(22 7.9 11.3)"/><rect x="13.2" y="10.6" width="3.2" height="6.2" rx="1.6" transform="rotate(22 14.8 13.7)"/></g>`}
    </svg>`;
    btn.addEventListener("click", () => {
      pickPetLook(i);
      if (!S.reminding) $('#pageSeg [data-page="1"]').click(); // 不在喝水提醒里，就回首页看效果
    });
    petSwatches.append(btn);
  });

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

  function headFrame(gaze) {
    let f = [0, 0, 1];
    let right = [1, 0, 0];
    let down = [0, 1, 0];

    [f, right] = spin(f, right, gaze.yaw * D2R);
    [down, f] = spin(down, f, gaze.pitch * D2R);
    [right, down] = spin(right, down, gaze.roll * D2R);
    return { f, right, down };
  }

  function eyePoses(gaze) {
    const { f, right, down } = headFrame(gaze);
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

  /* ---------------------- 小猫小狗：耳朵 ---------------------- */
  // 身体仍是正圆，眼睛仍是两枚胶囊。每个部件贴在头上一点（u 右 / v 下 / 其余朝前，单位 = 球半径），
  // 跟眼睛用同一个头部坐标系，所以转头、歪头、低头时一起动。
  // 只靠耳朵的轮廓认出猫和狗，不画鼻子、胡须、花纹（轮廓见 CAT_EAR / DOG_EAR，左耳镜像）
  // 猫耳用和身体同一条渐变，看起来是一整片；from = 深色那端的 x（左耳镜像，所以反过来）
  let earId = 0;
  const catEar = (from) => {
    const g = `petEar${earId++}`;
    return `<linearGradient id="${g}" gradientUnits="userSpaceOnUse" x1="${from}" y1="0" x2="${-from}" y2="0"><stop class="pet-a"/><stop class="pet-b" offset="1"/></linearGradient><path fill="url(#${g})" d="${CAT_EAR}"/><path class="pet-ear-in" d="${CAT_EAR_IN}"/>`;
  };
  const PET_SHAPES = {
    cat: [
      { layer: "back", u: 0, v: 0, z: 0, flip: true, follow: .6, svg: () => catEar(72) },
      { layer: "back", u: 0, v: 0, z: 0, follow: .6, svg: () => catEar(-72) },
    ],
    dog: [
      { layer: "front", u: 0, v: 0, z: 0, flip: true, follow: .5, svg: `<path class="pet-ear-dark" d="${DOG_EAR}"/>` },
      { layer: "front", u: 0, v: 0, z: 0, follow: .5, svg: `<path class="pet-ear-dark" d="${DOG_EAR}"/>` },
    ],
  };
  const petHosts = [$(".bot-pop", petStage), $("#pdBody")]; // 首页、喝水提醒
  let petParts = [[], []];

  function setPetShape(shape) {
    petParts = petHosts.map((host) => {
      ["back", "face", "front"].forEach((l) => { $(`.pet-${l}`, host).innerHTML = ""; });
      return (PET_SHAPES[shape] || []).map((part) => {
        const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
        g.innerHTML = typeof part.svg === "function" ? part.svg() : part.svg;
        $(`.pet-${part.layer}`, host).append(g);
        return { ...part, g };
      });
    });
  }

  /* ---------------------- 杯宠帽子 ---------------------- */
  // 圣诞帽是立体算出来的，不是贴图：帽檐 = 球面上的一圈，帽身 = 沿一条弯曲中线排开的圆片，毛球在末端。
  // 都用头部坐标系（右 / 上 / 前，单位 = 球半径），每一帧按当前角度投影，所以转头、歪头、抬头低头时一起动
  // 目前只是示意：只在总览页「圣诞帽」那一张里戴（?screen=hat），平时不戴
  const HAT_FOLLOW = { yaw: 1, pitch: .6, roll: 1 }; // 抬头低头只跟六成，帽檐不会压到眼睛
  const HAT_BRIM = { up: .84, r: .53 };              // 帽檐所在的高度和半径
  const HAT_LINE = [[0, .84, 0], [-.03, 1.29, -.02], [.32, 1.56, .08], [.57, 1.03, .37]]; // 帽身中线（三次贝塞尔）；帽尖搭向右前方，转头时毛球不会被帽身挡住
  const HAT_POM = .125;                              // 毛球半径
  const HAT_DISCS = 18;
  const petHat = $(".pet-hat", petStage);
  petHat.style.display = "none";
  petHat.innerHTML = `<linearGradient id="hatRed" gradientUnits="userSpaceOnUse" x1="-48" y1="0" x2="66" y2="0"><stop stop-color="#D3202B"/><stop offset="1" stop-color="#FF5A4F"/></linearGradient>
    <clipPath id="hatClip"><path/></clipPath>
    <path class="hat-shade"/><g clip-path="url(#hatClip)"><path fill="url(#hatRed)"/><path class="hat-fold"/></g><path class="hat-brim"/><circle class="hat-pom"/>`;
  const [hatClip, hatShade, hatBody, hatFold, hatBrim, hatPom] = petHat.querySelectorAll("path, circle");
  hatPom.setAttribute("r", (HAT_POM * BOT_R).toFixed(1));

  // 凸包：把相邻两片圆片连成一段帽身
  function hull(pts) {
    pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    const half = (list) => {
      const out = [];
      for (const p of list) {
        while (out.length > 1) {
          const [a, b] = out.slice(-2);
          if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
          out.pop();
        }
        out.push(p);
      }
      out.pop();
      return out;
    };
    return [...half(pts), ...half(pts.slice().reverse())];
  }

  function poseHat(gaze) {
    if (petHat.style.display === "none") return;
    const { f, right, down } = headFrame({ yaw: gaze.yaw * HAT_FOLLOW.yaw, pitch: gaze.pitch * HAT_FOLLOW.pitch, roll: gaze.roll * HAT_FOLLOW.roll });
    const world = ([u, v, w]) => [0, 1, 2].map((k) => (right[k] * u - down[k] * v + f[k] * w) * BOT_R);
    const d = (pts, close) => `M${pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L")}${close ? "Z" : ""}`;

    const discs = [];
    for (let i = 0; i <= HAT_DISCS; i++) {
      const t = i / HAT_DISCS;
      const s = 1 - t;
      const mix = (a, b, e, z) => [0, 1, 2].map((k) => a * HAT_LINE[0][k] + b * HAT_LINE[1][k] + e * HAT_LINE[2][k] + z * HAT_LINE[3][k]);
      const p = mix(s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t);
      const v = mix(-s * s, s * s - 2 * s * t, 2 * s * t - t * t, t * t); // 中线走向 = 圆片朝向
      const len = Math.hypot(...v);
      const n = v.map((x) => x / len);
      const e1 = [n[1], -n[0], 0].map((x) => x / Math.hypot(n[0], n[1]));
      const e2 = [n[1] * e1[2] - n[2] * e1[1], n[2] * e1[0] - n[0] * e1[2], n[0] * e1[1] - n[1] * e1[0]];
      const rad = HAT_BRIM.r * (.16 + .84 * Math.pow(s, .82));
      const ring = [];
      for (let a = 0; a < 20; a++) {
        const x = Math.cos(a * Math.PI / 10) * rad;
        const y = Math.sin(a * Math.PI / 10) * rad;
        ring.push(world([0, 1, 2].map((k) => p[k] + e1[k] * x + e2[k] * y)));
      }
      discs.push(ring);
    }
    hatBody.setAttribute("d", discs.slice(1).map((ring, i) => d(hull([...discs[i], ...ring]), true)).join("")
      + d(hull([...discs[5], ...discs[HAT_DISCS], world([.51, .84, .08])]), true)); // 帽尖耷拉下来贴着帽身，中间不留缝

    // 帽檐只画朝着观众的半圈，另外半圈在头后面
    const mid = Math.atan2(f[2], right[2]);
    const arc = (r) => Array.from({ length: 25 }, (_, i) => {
      const a = mid + (i / 24 - .5) * Math.PI;
      return world([Math.cos(a) * r, HAT_BRIM.up, Math.sin(a) * r]);
    });
    hatBrim.setAttribute("d", d(arc(HAT_BRIM.r * 1.04)));
    hatShade.setAttribute("d", d(arc(HAT_BRIM.r * 1.04).map((p) => [p[0], p[1] + 4])));

    // 帽檐以下的部分在头里面，裁掉（抬头时才看得出来）
    const front = arc(HAT_BRIM.r);
    const len = Math.hypot(down[0], down[1]);
    const [dx, dy] = [down[0] / len, down[1] / len]; // 画面里「往下」的方向
    const go = ([x, y], side, up) => [x + dy * side - dx * up, y - dx * side - dy * up];
    const [a, b] = front[0][0] * dy - front[0][1] * dx < front[24][0] * dy - front[24][1] * dx ? [front[0], front[24]] : [front[24], front[0]];
    hatClip.setAttribute("d", d([...(a === front[0] ? front : front.reverse()), go(b, 200, 0), go(b, 200, 300), go(a, -200, 300), go(a, -200, 0)], true));

    // 帽尖折下来的那道褶
    hatFold.setAttribute("d", d([[.44, .95, .24], [.42, 1.07, .24], [.36, 1.17, .22], [.27, 1.25, .21]].map(world)));

    const pom = world(HAT_LINE[3]);
    hatPom.setAttribute("cx", pom[0].toFixed(1));
    hatPom.setAttribute("cy", pom[1].toFixed(1));
  }

  function posePetParts(which, gaze) {
    if (!petParts[which].length) return;
    petParts[which].forEach(({ g, u, v, z, turn = 0, flip, follow = 1 }) => {
      // follow：垂耳软，只跟一半，也免得挡住眼睛
      const { f, right, down } = headFrame({ yaw: gaze.yaw * follow, pitch: gaze.pitch * follow, roll: gaze.roll * follow });
      const w = z ?? Math.sqrt(1 - u * u - v * v);
      const at = (k) => (right[k] * u + down[k] * v + f[k] * w) * BOT_R;
      const m = [right[0], right[1], down[0], down[1], at(0), at(1)].map((n) => n.toFixed(4));
      g.setAttribute("transform", `matrix(${m.join(" ")}) rotate(${turn})${flip ? " scale(-1 1)" : ""}`);
      if (z === undefined) g.style.opacity = at(2) > 8 ? 1 : 0; // 转到侧面看不见的就收起
    });
  }

  // 汗珠贴在右额角：和眼睛用同一个头部坐标系，转头、歪头、低头时位置、倾斜、宽窄一起变
  const petSweat = $(".pet-sweat", petStage);
  const SWEAT_AT = [.58, -.58, Math.sqrt(1 - 2 * .58 * .58)];
  function poseSweat(gaze) {
    const { f, right, down } = headFrame(gaze);
    const at = (k) => (right[k] * SWEAT_AT[0] + down[k] * SWEAT_AT[1] + f[k] * SWEAT_AT[2]) * BOT_R;
    const m = [right[0], right[1], down[0], down[1], BOT_C + at(0), BOT_C + at(1)].map((n) => n.toFixed(4));
    petSweat.setAttribute("transform", `matrix(${m.join(" ")})`);
  }

  function renderEyes(gaze) {
    // 疼的时候眼睛是「> <」，比平时宽：只小幅转头，免得被身体边缘切掉
    if (petStage.dataset.mood === "hot") gaze = { ...gaze, yaw: gaze.yaw * .6, pitch: gaze.pitch * .6, roll: gaze.roll * .6 };
    posePetParts(0, gaze);
    poseHat(gaze);
    poseSweat(gaze);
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
      const t = Math.max(0, Math.min(1, (now - gazeStart) / gazeDuration)); // 后台恢复时 now 可能早于起点，不夹住会算出极大值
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
    const el = Math.max(0, now - sleepyStart);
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
    S.peek = !S.dead; // 锁死后不先露出首页，直接是「长按解锁」
    S.unlockStep = 0;
    resetLockVisual();
    setPage(1);
    gazeAt(1, 1700);
    renderOverlays();
    resetIdleTimer();
  }

  function isPeeking() {
    return S.locked && S.peek && !S.sleeping && !(S.dead && !S.charging);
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
    clearTimeout(freeTimer);
    S.unlocking = false;
    lockAnim.innerHTML = "";
    ovLock.classList.remove("ready", "holding", "freeing");
    ovLock.style.setProperty("--p", "0");
    lockCircle.style.strokeDashoffset = LOCK_C.toFixed(2);
  }

  function resetIdleTimer() {
    clearTimeout(idleTimer);
    if (S.unlocking) return;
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

  function renderChrome(ov) {
    const onLid = ov === null && S.page === 0;
    pageDots.style.opacity = ov !== null || onLid ? "0" : "1";
  }

  const LAST_PAGE = 5; // 0 杯盖 1 首页 2 水温 3 饮水 4 UV 5 电量
  function setPage(index) {
    S.page = Math.max(firstPage(), Math.min(LAST_PAGE, index));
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
    S.temp = Math.max(4, Math.min(100, Math.round(t)));
    if (S.temp < 75) S.hotDismissed = false;
    else if (prev < 75 && S.temp >= 75) S.hotDismissed = false;

    const info = getThermalInfo(S.temp);
    oled.dataset.thermal = petSwatches.dataset.thermal = info.zone; // 杯宠和造型按钮一起变色
    tempValue.textContent = String(S.temp);
    hotTemp.textContent = String(S.temp);
    oled.classList.toggle("temp-3", S.temp >= 100); // 三位数：字小一点

    tempSlider.value = S.temp;
    tempSlider.style.setProperty("--p", `${knobPct(S.temp).toFixed(1)}%`);
    simTempVal.innerHTML = `${S.temp}<span class="u">°C</span>`;
    simTempVal.dataset.zone = info.zone;
    tempPresets.forEach((b) => b.classList.toggle("on", Number(b.dataset.temp) === S.temp));

    renderOverlays();
    updateHome();
    resetIdleTimer();
  }

  // 右侧控制面板的水温滑块填充：4℃ 在最左、100℃ 在最右，线性落位，两端各留 6%：
  // 45℃ → 43.6%，8℃ → 9.7%，66℃ → 62.8%，88℃ → 83.0%
  const TEMP_MIN = 4;
  const TEMP_MAX = 100;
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

    glanceNum.innerHTML = `${bottleLeftMl}<span>ml</span>`;
    if (glanceWater) glanceWater.style.transform = `translateY(${waterY.toFixed(2)}px)`;

    renderEdge(); // 今日进度画在屏幕边缘
    hydroLog.innerHTML = sipRows(3);
    hydroPct.innerHTML = `${pct}<span>%</span>`;
    hydroLiters.classList.toggle("is-done", S.drankMl >= S.goalMl);
    hydroLiters.innerHTML = S.drankMl >= S.goalMl ? "目标已完成" : `${liters}<span>/${goalL}L</span>`;

    if (animatePulse) {
      hydroRingBox.classList.remove("pulse");
      void hydroRingBox.offsetWidth;
      hydroRingBox.classList.add("pulse");
      setTimeout(() => hydroRingBox.classList.remove("pulse"), 420);
    }
  }

  // 演示用：每次喝水量随机，80–320ml、10ml 一档，不和上一次相同
  function randomSip() {
    const last = S.sipLog.length ? S.sipLog[0][1] : 0;
    let ml;
    do ml = 80 + Math.floor(Math.random() * 25) * 10; while (ml === last);
    return ml;
  }

  function logSip(amount = randomSip()) {
    // 连着点时把演示时钟往后拨 25–90 分钟，两条记录不会是同一个时间
    if (S.sipLog.length && S.sipLog[0][0] === clockText()) {
      clockSkipMin += 25 + Math.floor(Math.random() * 66);
    }
    wake();
    S.reminding = false;
    setPage(3); // 没有单独的反馈页：直接到今日饮水，灯环补上新增的一段，新记录排在最上面
    const before = S.drankMl;
    S.drankMl += amount;
    // 瓶里剩的不够这一口：先续满一瓶再喝
    if (S.bottleTotalMl - S.bottleDrankMl < amount) S.bottleDrankMl = 0;
    S.bottleDrankMl = Math.min(S.bottleTotalMl, S.bottleDrankMl + amount);
    S.lastSipMin = 0;
    S.sipLog.unshift([clockText(), amount]);
    // 刚好达标时先盖上 100% 反馈再刷新画面：灯环的增量动画要等反馈收起后才播，不能在背后播完
    if (before < S.goalMl && S.drankMl >= S.goalMl) {
      showHud("check", "100%", "green", CHECK_HUD_MS);
    }
    renderOverlays();
    renderHydration(true);
    resetIdleTimer();
  }

  /* ---------------------- UV 杀菌 ---------------------- */
  const UV_MIN = 10;
  const UV_MAX = 300;
  const UV_STEP = 10;
  let uvBumpTimer = null;

  function renderUV() {
    uvStage.classList.toggle("running", S.uvRunning);
    uvSec.innerHTML = `${S.uvLeft}<span>s</span>`;

    uvStatus.hidden = S.uvRunning; // 运行中不放文字
    uvStatus.textContent = lidSecured() ? "长按开启" : "锁好后开启";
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
    if (!lidSecured()) {
      S.uvAdjustOpen = false;
      renderOverlays();
      showHud("lock", "先锁好杯盖", "red", LOCK_FIRST_MS);
      return;
    }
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
        S.uvLeft = 60;
        S.uvTotal = 60;
        // 等通知盖住画面再换回「长按开启」，避免数字在眼前跳
        setTimeout(renderUV, 450);
        showHud("uvDone", "UV 已完成", "violet", 7500); // 可能在别的页面弹出，要写明是 UV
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

  /* ---------------------- 充电时的五页：充电 · 蓝牙 · 防丢 · SN 码 · 恢复出厂设置 ---------------------- */
  function setChargePage(index) {
    if (S.wipe !== "idle") setWipe("idle");
    S.chargePage = Math.max(0, Math.min(chargeViews.length - 1, index));
    chargePager.style.setProperty("--page", S.chargePage);
    ovCharge.classList.toggle("away", S.chargePage > 0); // 黄色电量边只在充电页显示
    [chargeViews, chargeDots, chargeSegBtns].forEach((list, k) =>
      list.forEach((el, i) => el.classList.toggle(k ? "on" : "active", i === S.chargePage)));
  }

  // 正显示充电的后四页
  function chargeExtra() {
    return S.chargePage > 0 && activeOverlay() === "charge";
  }

  function setBluetooth(on) {
    S.bluetooth = on;
    cvBt.classList.toggle("on", on);
    btTitle.textContent = on ? "蓝牙已开启" : "蓝牙已关闭";
    btStatus.textContent = on ? "长按关闭" : "长按开启";
  }

  function setFinder(on) {
    S.finder = on;
    cvFind.classList.toggle("on", on);
    findTitle.textContent = on ? "防丢已开启" : "防丢已关闭";
    findStatus.textContent = on ? "长按关闭" : "长按开启";
  }

  function chargeHold() {
    if (S.chargePage === 1) setBluetooth(!S.bluetooth);
    else if (S.chargePage === 2) setFinder(!S.finder);
    else if (S.chargePage === 4) setWipe("ask");
  }

  // 恢复出厂设置：只清「查找」的配对，和 AirTag 的重置一样，不动其他数据。
  // 重置本机不会解除原账号的激活锁，机主还要在手机「查找」里移除。长按只是进入确认，松手后再向左滑动才执行
  const WIPE_ASK_MS = 6000; // 不操作就自动取消
  const WIPE_TEXT = {
    idle: ["恢复出厂设置", "长按恢复"],
    ask: ["清除查找配对", ""],
  };
  let wipeTimer = null;
  function setWipe(step) {
    clearTimeout(wipeTimer);
    S.wipe = step;
    cvWipe.dataset.step = step;
    ovCharge.classList.toggle("wiping", step !== "idle");
    [wipeTitle.textContent, wipeStatus.textContent] = WIPE_TEXT[step];
    renderEdge();
    if (EMBED_SCREEN !== null) return; // 总览页里定格
    if (step === "ask") wipeTimer = setTimeout(() => setWipe("idle"), WIPE_ASK_MS);
  }

  function finishWipe() {
    clearTimeout(wipeTimer);
    setFinder(false);
    showHud("check", "已恢复", "green", CHECK_HUD_MS);
    // 等反馈盖住再换页，收起后停在防丢页：已关闭，可以重新配对
    wipeTimer = setTimeout(() => setChargePage(2), 500);
  }

  chargeSegBtns.forEach((btn, i) => btn.addEventListener("click", () => setChargePage(i)));

  /* ---------------------- 电量 & 覆盖态 ---------------------- */
  function renderBattery() {
    const low = S.battery < LOW_BATTERY;
    if (!low) S.lowBatAck = false;
    chargePct.innerHTML = batPct.innerHTML = `${S.battery}<span>%</span>`;
    viewBat.classList.toggle("low", low);
    ovCharge.classList.toggle("low", low);
    ovCharge.classList.toggle("full", S.battery >= 100); // 充满：闪电只灌一次就停住

    const target = S.battery / 100;
    if (S.charging) {
      // 充电中电量变化（例如切到低电演示）时，从当前弧长接着跑到新电量
      if (Math.abs(chargeTo - target) > 0.0001) animateCharge(target, chargeLevel);
    } else {
      paintCharge(target); // 未展示时先把边缘停在当前电量，下次插电重新起跑
    }
    renderEdge();
    updateHome();
  }

  function activeOverlay() {
    if (S.shutdown) return "shutdown";
    if (S.sleeping) return "sleep";
    if (S.locked && (!S.peek || (S.dead && !S.charging))) return "lock"; // 锁死后只有充电进度能直接看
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

  /* ---------------------- 提醒：杯宠喝水 ---------------------- */
  // 一轮约 9.6s：两侧波纹打招呼 → 看向弹出来的水杯 → 端到嘴边 → 眯眼喝 → 放下、冒爱心 → 杯子缩回去
  // 下面的关键帧都按 6.6s 的分镜写；喝水、开心两段用 pdTime 单独放慢，调快慢只改这两个数
  const PD_DRINK_SLOW = 2.4;                   // 喝水那段放慢几倍（约 2.5s）
  const PD_JOY_HOLD = 1500;                    // 开心时多停留多少毫秒
  const PD_DRINK = [2720, 3780];
  const PD_JOY_AT = 4760;                      // 第一次蹦完落地
  const PD_DRINK_ADD = (PD_DRINK[1] - PD_DRINK[0]) * (PD_DRINK_SLOW - 1);
  const PD_LOOP = 6600 + PD_DRINK_ADD + PD_JOY_HOLD;
  const PD_CALLS = [280, 700];                 // 打招呼的两次波纹
  const PD_GULPS = [2720, 2990, 3260, 3530];   // 每一口
  const PD_FULL = .72;                         // 杯里的水：开始 / 喝完
  const PD_LAST = .18;
  const pd = {};
  ["Body", "EyeL", "EyeR", "EyeMatL", "EyeMatR", "Cup", "Level", "Surf"]
    .forEach((k) => (pd[k] = $(`#pd${k}`)));
  const pdJoy = $$(".pd-joy");
  const pdHearts = $$(".pd-heart");
  const pdWaves = $$(".pd-wave");
  const pdSparks = $$(".pd-spark");
  const pdDrops = $$(".pd-drop");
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

  // 杯子内壁（杯子自己的坐标，左上杯沿为原点）
  const PD_GLASS = [[1, 0], [57, 0], [50, 70], [8, 70]];
  function pdArea(poly) {
    return Math.abs(poly.reduce((s, [x, y], i) => {
      const [u, v] = poly[(i + 1) % poly.length];
      return s + x * v - u * y;
    }, 0)) / 2;
  }

  // 杯子转了 deg 度、装着 v 的水时，水平水面有多高（以左上杯沿为 0，向下为正）
  function pdWaterY(deg, v) {
    const c = Math.cos(deg * D2R);
    const s = Math.sin(deg * D2R);
    const g = PD_GLASS.map(([x, y]) => [x * c - y * s, x * s + y * c]);
    const want = pdArea(g) * v;
    let lo = Math.min(...g.map((p) => p[1]));
    let hi = Math.max(...g.map((p) => p[1]));
    for (let k = 0; k < 14; k++) {
      const m = (lo + hi) / 2;
      const under = [];
      g.forEach((p, i) => {
        const q = g[(i + 1) % 4];
        if (p[1] >= m) under.push(p);
        if ((p[1] >= m) !== (q[1] >= m)) under.push([p[0] + (q[0] - p[0]) * (m - p[1]) / (q[1] - p[1]), m]);
      });
      if (pdArea(under) > want) lo = m;
      else hi = m;
    }
    return (lo + hi) / 2;
  }

  // 剩 v 的水时，杯子要仰多少度水面才刚好到嘴边：越喝越仰
  function pdSipTilt(v) {
    let lo = 0;
    let hi = 88;
    for (let k = 0; k < 10; k++) {
      const m = (lo + hi) / 2;
      if (pdWaterY(-m, v) > 1.5) lo = m;
      else hi = m;
    }
    return hi;
  }

  // 弹出：冲过头一点再回来
  const pdPop = (u) => (u <= 0 ? 0 : u >= 1 ? 1 : 1 + 2.4 * (u - 1) ** 3 + 1.4 * (u - 1) ** 2);

  // 实际播放时间 → 分镜时间
  function pdTime(now) {
    const [a, b] = PD_DRINK;
    if (now <= a) return now;
    if (now <= b + PD_DRINK_ADD) return a + (now - a) / PD_DRINK_SLOW;
    const t = now - PD_DRINK_ADD;
    return t <= PD_JOY_AT ? t : Math.max(PD_JOY_AT, t - PD_JOY_HOLD);
  }

  // now：这一轮播到第几毫秒；pre：进场过渡，1 = 首页那只的样子，0 = 正对着你
  function pdPose(now, pre = 0) {
    const t = pdTime(now);
    const joyMs = now - PD_JOY_AT - PD_DRINK_ADD; // 开心停留的这段走到哪了
    let gulp = 0;
    PD_GULPS.forEach((g) => {
      const u = (t - g) / 250;
      if (u > 0 && u < 1) gulp = Math.sin(u * Math.PI);
    });
    const drunk = pdKey(t, [[2700, 0], [3780, 1]]);

    // 身体：打招呼时跟着波纹轻轻鼓两下；喝时略抬、后仰；放下杯子开心蹦一下
    let call = 0;
    PD_CALLS.forEach((g) => {
      const u = (t - g + 60) / 330;
      if (u > 0 && u < 1) call = Math.sin(u * Math.PI);
    });
    const hop = pdKey(t, [[4060, 0], [4160, -.35], [4340, 1], [4540, 0], [4630, -.2], [4760, 0]])
      + pdKey(joyMs, [[420, 0], [520, -.28], [690, .75], [880, 0], [960, -.14], [1080, 0]]); // 停留时再小蹦一下
    const sway = 4 * Math.sin(joyMs / 1000 * 2 * Math.PI * .8) * pdKey(joyMs, [[0, 0], [250, 1], [PD_JOY_HOLD - 250, 1], [PD_JOY_HOLD, 0]]);
    const drink = pdKey(t, [[2380, 0], [2720, 1], [3800, 1], [4020, 0]]);
    const sx = 1 + .035 * call + .012 * gulp - .025 * hop;
    const sy = 1 + .035 * call - .015 * gulp + .04 * hop;
    const x = pdKey(t, [[1080, 120], [1420, 103], [4260, 103], [4640, 120]]);
    const y = 200 + 72 * (1 - sy) - 12 * Math.max(0, hop) - 6 * drink - 45 * pre;
    const lean = pdKey(t, [[1080, 0], [1400, 4], [2000, 3], [2700, -5], [3780, -8], [4060, 0]]) * (1 - pre) + sway;
    pd.Body.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${lean.toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)})`);

    // 眼睛：正对你 → 看向水杯 → 跟着杯子到嘴边 → 眯眼喝 → 看着杯子放下 → 笑眼转回正面
    const gaze = {
      yaw: pdKey(t, [[1080, 0], [1360, 27], [1960, 27], [2360, 10], [2720, 2], [3700, 2], [3860, 10], [4100, 24], [4300, 24], [4640, 0]]),
      pitch: pdKey(t, [[1080, 9], [1360, -2], [1960, -2], [2360, 13], [2720, 17], [3700, 17], [3860, 12], [4100, -2], [4300, -2], [4640, 7], [5400, 9]]),
      roll: pdKey(t, [[1080, 0], [1360, -13], [1960, -13], [2360, -10], [2700, 0], [3700, 0], [3860, -10], [4100, -11], [4300, 8], [4640, 0]]),
      wx: 1.04,
    };
    if (pre) for (const k in gaze) gaze[k] = lerp(gaze[k], pdHome[k], pre);
    const joy = pdKey(t, [[2520, 0], [2640, 1], [3700, 1], [3800, 0], [4060, 0], [4180, 1], [5180, 1], [5300, 0]]);
    const blink = pdKey(t, [[960, 0], [1030, 1], [1110, 0], [5540, 0], [5610, 1], [5700, 0]]);
    posePetParts(1, gaze);
    eyePoses(gaze).forEach((p, i) => {
      const s = i ? "R" : "L";
      const w = gaze.wx;
      const k = Math.max(.05, 1 - 2 * joy) * (1 - .84 * blink);
      pd[`EyeMat${s}`].style.opacity = joy > .48 ? 0 : 1;
      pdJoy[i].style.opacity = joy > .48 ? 1 : 0;
      pdJoy[i].setAttribute("transform", `scale(1 ${Math.min(1, Math.max(0, joy * 2 - .9)).toFixed(3)})`);
      pd[`Eye${s}`].setAttribute("transform", `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)})`);
      pd[`EyeMat${s}`].setAttribute("transform", `matrix(${(p.a * w).toFixed(4)} ${(p.b * w).toFixed(4)} ${(p.c * k).toFixed(4)} ${(p.d * k).toFixed(4)} 0 0)`);
    });

    // 两侧波纹：贴着身体出发，往外走着淡掉
    pdWaves.forEach((n, i) => {
      const u = (t - PD_CALLS[i]) / 560;
      const on = u > 0 && u < 1 && !pre;
      n.style.opacity = on ? Math.min(1, u * 8) * (1 - u) ** 1.2 : 0;
      if (on) n.setAttribute("transform", `translate(120 200) scale(${(1.13 + .22 * (1 - (1 - u) ** 2)).toFixed(4)})`);
    });

    // 水杯：在右下弹出来，杯沿搭到两眼下方喝，越喝越仰，喝完放回原处再缩回去
    const hold = pdKey(t, [[1960, 0], [2420, 1], [3840, 1], [4160, 0]]);
    const lr = lean * D2R;
    const lipX = x + 17 * Math.cos(lr) - 43 * Math.sin(lr);
    const lipY = y + 17 * Math.sin(lr) + 43 * Math.cos(lr);
    const pop = t < 3000 ? pdPop((t - 1200) / 330) : 1 - pdKey(t, [[4960, 0], [5220, 1]]);
    const water = lerp(PD_FULL, PD_LAST, drunk);
    const sip = drink > .98 ? pdSipTilt(water) : 0;
    const tilt = t < 2720
      ? pdKey(t, [[1960, 0], [2380, 20], [2500, 20], [2720, pdSipTilt(PD_FULL)]])
      : t < 3800 ? sip : pdKey(t, [[3800, pdSipTilt(PD_LAST)], [4000, 20], [4160, 0]]);
    // 弹出 / 缩回以杯子中下部为中心
    const cx = lerp(158, lipX, hold) + 26 * (1 - pop);
    const cy = lerp(232, lipY, hold) + 34 * (1 - pop) - 5 * Math.sin(Math.PI * hold);
    pd.Cup.style.opacity = pop > .02 && t > 1200 ? 1 : 0;
    pd.Cup.setAttribute("transform", `translate(${cx.toFixed(2)} ${cy.toFixed(2)}) rotate(${(-tilt).toFixed(2)}) scale(${(.92 * pop).toFixed(4)})`);
    pd.Level.setAttribute("transform", `rotate(${tilt.toFixed(2)})`);
    const level = pdWaterY(-tilt, water);
    const slosh = 1.5 + 1.2 * Math.abs(Math.sin(Math.PI * hold)) + .8 * pdKey(t, [[1200, 1], [1800, 0]]);
    let w = "M-90 160";
    for (let px = -90; px <= 140; px += 5) w += `L${px} ${(level + slosh * Math.sin(px * .12 + now * .009)).toFixed(2)}`;
    pd.Surf.setAttribute("d", `${w}L140 160Z`);

    // 杯子弹出时头上三道小亮线
    const sp = (t - 1480) / 420;
    pdSparks.forEach((n, i) => {
      const on = sp > 0 && sp < 1;
      const a = (-128 + i * 38) * D2R;
      const r0 = 14 + 10 * (1 - (1 - sp) ** 2);
      const r1 = r0 + 9 * Math.sin(Math.PI * Math.min(1, sp * 1.1));
      n.style.opacity = on ? Math.min(1, (1 - sp) * 2.5) : 0;
      if (!on) return;
      n.setAttribute("x1", (186 + r0 * Math.cos(a)).toFixed(2));
      n.setAttribute("y1", (228 + r0 * Math.sin(a)).toFixed(2));
      n.setAttribute("x2", (186 + r1 * Math.cos(a)).toFixed(2));
      n.setAttribute("y2", (228 + r1 * Math.sin(a)).toFixed(2));
    });

    // 每咽一口，嘴边冒一颗小水珠
    pdDrops.forEach((n, i) => {
      const u = (t - PD_GULPS[i] - 30) / 330;
      const on = u > 0 && u < 1;
      n.style.opacity = on ? Math.min(1, (1 - u) * 2.2) : 0;
      if (!on) return;
      n.setAttribute("cx", (lipX - 7 - 5 * u + (i % 2 ? 2 : 0)).toFixed(2));
      n.setAttribute("cy", (lipY - 2 + (i % 2 ? -9 : 7) * u).toFixed(2));
      n.setAttribute("r", (4.6 * Math.sin(Math.PI * Math.min(1, .2 + u * .7))).toFixed(2));
    });

    // 喝完：右上一颗大的、左上一颗小的，冒出来慢慢上浮，最后缩没
    const cat = petShape === "cat"; // 小猫的耳朵在头顶，爱心往外让一点
    [[cat ? 200 : 174, cat ? 128 : 126, 4200, 1.7], [cat ? 40 : 62, 142, 4300, 1]].forEach(([hx, hy, t0, k], i) => {
      const s = pdPop((t - t0) / 300) * (1 - pdKey(t, [[5080 + i * 40, 0], [5300 + i * 40, 1]]));
      pdHearts[i].style.opacity = s > .02 ? 1 : 0;
      if (s <= .02) return;
      const u = Math.max(0, now - t0 - PD_DRINK_ADD) / 1000;
      pdHearts[i].setAttribute("transform", `translate(${(hx + 2 * Math.sin(u * 3 + i)).toFixed(2)} ${(hy - 9 * (1 - Math.exp(-u * 1.3)) + 1.5 * Math.sin(u * 4 + i)).toFixed(2)}) rotate(${i ? -8 : 6}) scale(${(k * s).toFixed(3)})`);
    });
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
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return pdPose(3900);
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
    if (!S.locked) { // 解开了（包括从右侧面板直接切走）：锁死状态一起清掉
      S.dead = false;
      if (S.unlocking) resetLockVisual();
    }
    const ov = activeOverlay();
    if (ov === "remind" && prevOverlayId !== "remind") replayRemindAnim();
    if (ov !== "remind" && prevOverlayId === "remind") syncPetDrink(false);
    prevOverlayId = ov;
    const wasCharge = ovCharge.classList.contains("show");
    if (ov !== "charge" && S.wipe !== "idle") setWipe("idle"); // 拔掉电源或息屏：取消恢复
    ovSleep.classList.toggle("show", ov === "sleep");
    ovLock.classList.toggle("show", ov === "lock");
    ovLowBat.classList.toggle("show", ov === "lowbat");
    ovShutdown.classList.toggle("show", ov === "shutdown");
    ovShutdown.classList.toggle("off", S.shutdown === "off");
    shutdownPct.innerHTML = `${S.battery}<span>%</span>`;
    lowBatPct.innerHTML = `${S.battery}<span>%</span>`;
    ovUvAdjust.classList.toggle("show", ov === "uvadj");
    // 无线充电：充电页、低电量页一起倒过来。退出时充电页保持倒置淡出，不在淡出途中翻正
    const flipped = S.charging && S.wireless;
    if (S.charging) ovCharge.classList.toggle("flipped", flipped);
    if (ov === "lowbat") ovLowBat.classList.toggle("flipped", flipped);
    ovCharge.classList.toggle("show", ov === "charge");
    edgeRing.classList.toggle("flipped", flipped);
    chargeSeg.hidden = !S.charging;
    if (S.charging && !prevCharging) setChargePage(0); // 每次插电都从充电页开始
    ovCharge.classList.toggle("low", S.battery < LOW_BATTERY);
    ovPower.classList.toggle("show", ov === "unpowered");
    ovLidWarn.classList.toggle("show", ov === "lidwarn");
    ovRemind.classList.toggle("show", ov === "remind");
    ovHot.classList.toggle("show", ov === "hot");
    if (ov !== "hot") {
      clearTimeout(hotTimer);
      hotTimer = null;
    } else if (!hotTimer && EMBED_SCREEN === null) { // 总览页里定格不收
      hotTimer = setTimeout(() => {
        S.hotDismissed = true; // 降到 75° 以下再升上来才会重新提示
        renderOverlays();
      }, HOT_MS);
    }

    // 每次插电（进入充电覆盖态）都把边缘从 0 跑到当前电量；退出时收起
    if (ov === "charge" && !wasCharge) startChargeSweep();
    else if (ov !== "charge" && wasCharge) stopChargeSweep();

    // 拔出电源：弹出当前电量约 1.6 秒（低电量时为红色）
    if (prevCharging && !S.charging && !S.sleeping && !S.locked && !S.shutdown) {
      showHud("battery", `${S.battery}%`, S.battery < LOW_BATTERY ? "red" : "default", 1600);
    }
    prevCharging = S.charging;

    renderChrome(ov);
    renderEdge();

    btnCharge.classList.toggle("active", S.charging && !S.wireless);
    btnWireless.classList.toggle("active", S.charging && S.wireless);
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

  // 完全锁死：提示「已锁定」，回到长按解锁那一步
  function deadlock() {
    S.dead = true;
    S.unlockStep = 0;
    S.peek = false;
    showHud("lock", "已锁定", "green", LOCK_HUD_MS);
    resetLockVisual();
    renderOverlays();
    resetIdleTimer();
  }

  // 锁死后的解锁动画：锁梁弹开 →「已解锁」→ 圆环向外散开
  function playFree() {
    ovLock.classList.remove("ready", "holding");
    lockCircle.style.strokeDashoffset = "0";
    lockAnim.innerHTML = hudLockIcon(true);
    ovLock.classList.add("freeing");
  }

  function completeUnlock() {
    if (S.unlocking) return;
    if (S.dead) {
      S.unlocking = true;
      clearTimeout(idleTimer);
      playFree();
      freeTimer = setTimeout(() => {
        S.unlocking = false;
        S.dead = false;
        finishUnlock();
        freeTimer = setTimeout(resetLockVisual, 600); // 等锁屏淡出后再复位，不闪回锁着的样子
      }, FREE_MS);
      return;
    }
    resetLockVisual();
    finishUnlock();
  }

  function finishUnlock() {
    S.sleeping = false;
    S.locked = false;
    S.unlockStep = 0;
    // 杯盖未盖好时开锁先提示杯盖页，否则直接进首页
    setPage(lidPrompt() ? 0 : 1);
    gazeAt(1, 1700); // 解锁后先看向正前方
    renderLid();
    renderOverlays();
    resetIdleTimer();
  }

  /* ---------------------- 核心手势处理（轻触 / 滑动 / 长按） ---------------------- */
  function onTap() {
    if (S.shutdown || S.unlocking) return; // 已关机 / 即将关机：触摸无响应，只能接电源；解锁动画播完前也不响应
    const ov = activeOverlay();
    // 息屏或锁定时：点击不会直接解锁，只点亮锁定引导界面
    if (ov === "sleep") {
      wakeToHome();
      return;
    }
    if (S.wipe === "ask") { setWipe("idle"); return; } // 轻点 = 取消恢复
    if (chargeExtra()) return; // 后四页轻点没有动作：怎么操作页面上写着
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
      logSip();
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
      logSip();
    } else if (S.page === 4) {
      showHud("uv", S.uvRunning ? "长按关闭" : "长按开启", "violet", 1300);
      if (S.uvRunning) {
        // 图标和运行页同一位置、同一角度接着转，看起来只有数字换成了文字
        const icon = $(".uvt", hudIcon);
        icon.classList.add("on");
        const [from] = $(".uv-ic", uvStage).getAnimations();
        const [to] = icon.getAnimations();
        if (from && to) to.currentTime = from.currentTime;
      }
    }
  }

  function onSwipe(dir) {
    if (S.shutdown || S.unlocking) return; // 已关机 / 即将关机：触摸无响应，只能接电源；解锁动画播完前也不响应
    // dir: +1 向左滑(下一页)，-1 向右滑(上一页 / 右滑解锁)
    const ov = activeOverlay();
    if (ov === "sleep") {
      wakeToHome();
      return;
    }
    if (ov === "charge") {
      if (S.dead && S.chargePage === 0) { // 锁死后不能翻到蓝牙、防丢
        askUnlock();
        return;
      }
      if (S.wipe === "ask") {
        if (dir === 1) finishWipe(); // 向左滑动 = 确认
        else setWipe("idle"); // 向右 = 取消
        return;
      }
      setChargePage(S.chargePage + dir);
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
      } else if (S.unlockStep === 1 && dir === 1) {
        deadlock();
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
    if (S.shutdown || S.unlocking) return; // 已关机 / 即将关机：触摸无响应，只能接电源；解锁动画播完前也不响应
    const ov = activeOverlay();
    if (chargeExtra()) {
      setChargePage(0);
      return;
    }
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
    if (S.shutdown || S.unlocking) return; // 已关机 / 即将关机：触摸无响应，只能接电源；解锁动画播完前也不响应
    const ov = activeOverlay();
    if (S.sleeping || S.locked || ov === "lidwarn") return;
    enterSleep();
  }

  function onHoldComplete(doneMode) {
    if (doneMode === "charge") {
      chargeHold();
      return;
    }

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

    // 时长调整页：长按退出，不开启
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
    } else if (!lidSecured()) {
      showHud("lock", "先锁好杯盖", "red", LOCK_FIRST_MS); // UV 只有杯盖锁好才能启动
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
  let holdMode = null; // "lock" | "lid" | "uv" | "charge"
  let tapCount = 0;
  let tapTimer = null;

  function registerTap() {
    // 息屏/锁定时不等待连点延迟，立即响应点亮锁定界面
    if ((S.sleeping || S.locked) && !chargeExtra()) {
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
    if (S.shutdown || S.unlocking) return; // 已关机 / 即将关机：触摸无响应，只能接电源；解锁动画播完前也不响应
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

    if (chargeExtra()) {
      if (S.chargePage === 3 || S.wipe !== "idle") return; // SN 码只展示；恢复确认时只认滑动
      holdMode = "charge";
    } else if (S.locked) {
      holdMode = "lock";
      // 亮屏后按住：立刻转到锁屏，实时展示 1s 蓄能圆环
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
        lockCircle.style.strokeDashoffset = (LOCK_C * (1 - p)).toFixed(2);
      } else if (holdMode === "lid") {
        setLidHoldReveal(p);
      } else if (holdMode === "charge") {
        holdEdge(S.chargePage === 4 ? "red" : "blue", raw);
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
        lockCircle.style.strokeDashoffset = LOCK_C.toFixed(2);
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
    // 无线充电时杯子倒扣，手指的左右在画面里正好相反
    const dragX = () => (activeOverlay() === "charge" && S.wireless ? -dx : dx);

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
        } else if (e.clientX - startX < -24) { // 反向滑：完全锁死
          down = false;
          activeId = null;
          deadlock();
        }
        return;
      }

      if (holdDone && S.wipe === "ask") return; // 长按完要先松手，再滑才算确认

      dx = e.clientX - startX;
      if (Math.abs(dx) > 12 && !swiped) {
        swiped = true;
        stopHold(true);
        if (activeOverlay() === null && !S.locked) pager.classList.add("dragging");
        if (activeOverlay() === "charge") chargePager.classList.add("dragging");
      }
      if (swiped && activeOverlay() === "charge") {
        const d = dragX();
        const atEnd = (S.chargePage === 0 && d > 0) || (S.chargePage === chargeViews.length - 1 && d < 0) || S.wipe !== "idle";
        chargePager.style.setProperty("--drag", `${(atEnd ? d * 0.28 : d).toFixed(1)}px`);
      }
      if (swiped && activeOverlay() === null && !S.locked) {
        let offset = dx;
        if ((S.page === firstPage() && dx > 0) || (S.page === LAST_PAGE && dx < 0)) {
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

      [pager, chargePager].forEach((el) => {
        el.classList.remove("dragging");
        el.style.setProperty("--drag", "0px");
      });

      if (holdDone) return;

      if (swiped && Math.abs(dx) > 22) {
        clearTimeout(tapTimer);
        tapCount = 0;
        onSwipe(dragX() < 0 ? 1 : -1);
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

  // 已盖好时的锁定 / 开锁：点亮屏幕并全屏提示约 2 秒
  lidLockSegBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
      const want = btn.dataset.locked === "1";
      if (S.sleeping || S.locked) wake();
      if (S.lidLocked !== want) toggleLidLock();
      else showHud(want ? "lock" : "lockOpen", want ? "已锁定" : "已开锁", want ? "green" : "red", LOCK_HUD_MS);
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
    logSip();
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

  // 有线 / 无线共用：再点同一个 = 断开，点另一个 = 换一种方式重新起跑
  function toggleCharge(wireless) {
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
    const switching = S.charging && S.wireless !== wireless;
    S.charging = switching || !S.charging;
    if (S.charging) S.wireless = wireless;
    renderOverlays();
    if (switching && activeOverlay() === "charge") startChargeSweep();
    resetIdleTimer();
  }
  btnCharge.addEventListener("click", () => toggleCharge(false));
  btnWireless.addEventListener("click", () => toggleCharge(true));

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
    if (!S.charging) S.wireless = false; // 正在无线充电时充满，反馈保持倒置
    S.charging = true;
    S.lowBatAck = false;
    S.uvAdjustOpen = false;
    renderBattery();
    renderOverlays();
    showHud("check", "100%", "green", CHECK_HUD_MS);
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
    S.sipLog = demoSipLog();
    clockSkipMin = 0;
    S.battery = 84;
    clearTimeout(shutdownTimer);
    S.shutdown = null;
    S.lid = "closed";
    S.lidLocked = false;
    S.uvRunning = false;
    S.uvLeft = 60;
    S.uvTotal = 60;
    S.uvAdjust = 60;
    S.uvAdjustOpen = false;
    S.sleeping = false;
    S.dead = false;
    S.locked = false;
    S.unlockStep = 0;
    S.charging = false;
    S.unpowered = false;
    S.reminding = false;
    S.lowBatAck = false;
    setBluetooth(false);
    setFinder(false);
    resetLockVisual();
    pickPetLook(0);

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

  /* ---------------------- 软件时钟（09:41 起走时，用于饮水记录的时间） ---------------------- */
  const CLOCK_START_MIN = 9 * 60 + 41;
  const clockBase = Date.now();
  let clockSkipMin = 0; // 演示喝水时额外往后拨的分钟数

  function clockText(sep = ":") {
    const elapsedMin = Math.floor((Date.now() - clockBase) / 60000);
    const total = (CLOCK_START_MIN + elapsedMin + clockSkipMin) % (24 * 60);
    const hh = String(Math.floor(total / 60)).padStart(2, "0");
    const mm = String(total % 60).padStart(2, "0");
    return `${hh}${sep}${mm}`;
  }

  /* ---------------------- 初始化 ---------------------- */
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
  pickPetLook(0);
  startGaze();

  /* ---------------------- 总览页：把屏幕定格在指定界面 ---------------------- */
  if (EMBED_SCREEN !== null) {
    const hold = (...args) => { showHud(...args); clearTimeout(hudTimer); };
    // 动画只播一轮，总览里循环看。播完的动画 getAnimations 取不到，所以开头就存下来
    const replayHud = (every) => {
      const anims = hudFlash.getAnimations({ subtree: true }).filter((an) => an.animationName);
      setInterval(() => anims.forEach((an) => { an.currentTime = 0; an.play(); }), every);
    };
    const loopHud = (...args) => { hold(...args); setInterval(() => hold(...args), 2800); }; // 只播一遍，总览里循环看
    const lock = (cls, progress) => {
      S.locked = true;
      S.unlockStep = cls === "ready" ? 1 : 0;
      renderOverlays();
      if (cls) ovLock.classList.add(cls);
      lockCircle.style.strokeDashoffset = (LOCK_C * (1 - progress)).toFixed(2);
    };
    const temp = (t) => { S.hotDismissed = true; setTemp(t); S.hotDismissed = true; renderOverlays(); setPage(2); };
    const chargeAt = (page) => { S.charging = true; renderOverlays(); setChargePage(page); };
    const homeAt = (t) => { temp(t); setPage(1); };
    // 把杯宠定在某个角度，不再自己转头
    const pinPet = ({ pose = 1, look = 0 }) => { // 尺寸标注页用
      homeAt(45);
      pickPetLook(look);
      clearTimeout(gazeTimer);
      cancelAnimationFrame(gazeRAF);
      gazeCurrent = { ...GAZE_POSES[pose] };
      renderEyes(gazeCurrent);
    };
    const battery = (pct, ack) => { S.battery = pct; S.lowBatAck = ack; renderBattery(); renderOverlays(); };
    const remind = (anim) => {
      S.remindAnim = anim;
      S.reminding = true;
      renderRemindAnim();
      renderOverlays();
      if (anim === "suction") setInterval(replayRemindAnim, 7000); // 这款只播一遍，总览里循环看
    };
    const uv = (patch) => { S.lidLocked = true; renderLid(); Object.assign(S, patch); renderUV(); setPage(4); };
    const SCREENS = {
      "lock": () => lock("", 0),
      "lock-hold": () => lock("holding", .55),
      "lock-swipe": () => lock("ready", 1),
      "home": () => setPage(1),
      "edge-locked": () => { S.lidLocked = true; renderLid(); setPage(1); },
      "edge-open": () => setPage(1),
      "edge-locked-uv": () => { S.lidLocked = true; renderLid(); uv({ uvRunning: true, uvLeft: 24 }); setPage(1); },
      "edge-lid-open": () => { S.lid = "loose"; renderLid(); renderLidPrompt(); setPage(1); },
      // 尺寸标注页（pet-spec.html）的底图：圆球正面不动，小猫小狗照常转头
      "pet-spec": () => { edgeRing.style.display = "none"; pinPet({}); },
      "pet-spec-cat": () => { edgeRing.style.display = "none"; homeAt(45); pickPetLook(1); },
      "pet-spec-dog": () => { edgeRing.style.display = "none"; homeAt(45); pickPetLook(2); },
      "hat": () => { homeAt(45); petHat.style.display = ""; renderEyes(gazeCurrent); },
      "home-8": () => homeAt(8),
      "home-45": () => homeAt(45),
      "home-66": () => homeAt(66),
      "home-88": () => homeAt(88),
      "home-low": () => { battery(15, true); setPage(1); },
      "lid": () => { S.lid = "loose"; renderLid(); renderLidPrompt(); setPage(0); },
      "temp-45": () => temp(45),
      "temp-100": () => temp(100),
      "home-100": () => homeAt(100),
      "temp-8": () => temp(8),
      "temp-66": () => temp(66),
      "temp-88": () => temp(88),
      "hydro": () => setPage(3),
      "hydro-done": () => { S.sipLog.unshift(["09:30", 280], ["09:08", 220], ["08:46", 250]); S.drankMl = S.goalMl; renderHydration(false); setPage(3); },
      "uv-off": () => uv({}),
      "uv-hold": () => { uv({}); edgeHold = { key: "hold", tone: "violet", p: .48 }; renderEdge(); },
      "uv-on": () => {
        uv({ uvRunning: true, uvLeft: 24 });
        setInterval(() => { S.uvLeft = S.uvLeft > 1 ? S.uvLeft - 1 : 24; renderUV(); }, 1000); // 总览里每秒倒数，数完从 24 重来
      },
      "uv-adjust": () => { S.lidLocked = true; renderLid(); openUvAdjust(); },
      "hot": () => setTemp(88),
      "lid-warn": () => { ovLidWarn.classList.add("show"); edgeRing.style.display = "none"; },
      "power": () => { S.unpowered = true; renderOverlays(); },
      "charge": () => { S.charging = true; renderOverlays(); },
      "charge-bt": () => chargeAt(1),
      "charge-bt-on": () => { chargeAt(1); setBluetooth(true); },
      "charge-find": () => chargeAt(2),
      "charge-find-on": () => { chargeAt(2); setFinder(true); },
      "charge-sn": () => chargeAt(3),
      "charge-wipe": () => chargeAt(4),
      "charge-wipe-ask": () => { chargeAt(4); setWipe("ask"); },
      "hud-wiped": () => { hold("check", "已恢复", "green"); replayHud(5000); },
      "charge-full": () => { S.charging = true; battery(100, false); },
      "charge-low": () => { S.charging = true; battery(15, true); },
      "wireless": () => { S.charging = S.wireless = true; renderOverlays(); },
      "wireless-full": () => { S.charging = S.wireless = true; battery(100, false); },
      "wireless-low": () => { S.charging = S.wireless = true; battery(15, true); },
      "hud-wireless-full": () => { S.charging = S.wireless = true; hold("check", "100%", "green"); replayHud(5000); },
      "bat": () => setPage(5),
      "bat-low": () => { battery(15, true); setPage(5); },
      "low": () => battery(15, false),
      "shutdown": () => { S.shutdown = "warn"; battery(1, false); },

      "hud-full": () => { hold("check", "100%", "green"); replayHud(5000); },
      "hud-uv-on": () => hold("uvTurnOn", "UV · 打开", "violet"),
      "hud-uv-off": () => hold("uvTurnOff", "UV · 关闭", "violet"),
      "hud-uv-done": () => {
        hold("uvDone", "UV 已完成", "violet");
        replayHud(8500);
      },
      "hud-uv-needlock": () => hold("lock", "先锁好杯盖", "red"),
      "hud-locked": () => { S.lidLocked = true; renderLid(); loopHud("lock", "已锁定", "green"); },
      "hud-unlocked": () => loopHud("lockOpen", "已开锁", "red"),
      "remind": () => remind("pet"),
      "remind-water": () => remind("suction"), // 旧版水面，保留备用
    };
    document.body.prepend(oledFrame);
    setPage(1);
    (SCREENS[EMBED_SCREEN] || SCREENS.home)();
  }

})();
