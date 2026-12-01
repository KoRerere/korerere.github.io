const cycle = 5000;
const blurred = { opacity: 0, filter: "blur(.25em)" };
const sharp = { opacity: 1, filter: "blur(0)" };
const logoFrames = [
  { offset: 0, ...blurred },
  { offset: 0.09, ...sharp },
  { offset: 0.5, ...sharp },
  { offset: 0.6, ...blurred },
  { offset: 1, ...blurred },
];
const visible = { ...sharp, transform: "translateY(0) scale(1)" };
const exit = { ...blurred, transform: "translateY(.23em) scale(.74)" };
const letterFrames = [
  { offset: 0, opacity: 0, filter: "blur(.18em)", transform: "translateY(-.23em) scale(.74)" },
  { offset: 0.09, ...visible },
  { offset: 0.5, ...visible },
  { offset: 0.58, ...exit },
  { offset: 1, ...exit },
];

for (const stage of document.querySelectorAll(".platform-rotation-waapi")) {
  const rows = stage.querySelectorAll(".platform-row");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const animations = [];

  function clearMotion() {
    animations.forEach((animation) => animation.cancel());
    animations.length = 0;
  }

  const syncMotion = () => {
    clearMotion();
    stage.classList.toggle("is-animating", !reducedMotion.matches);
    if (reducedMotion.matches) return;

    const timing = {
      duration: cycle,
      iterations: Infinity,
      fill: "both",
    };
    rows.forEach((row, rowIndex) => {
      const delay = (rowIndex * cycle) / 2 - 800;
      const icon = row.querySelector(".platform-icon");
      if (icon) animations.push(icon.animate(logoFrames, { ...timing, delay }));
      row.querySelectorAll(".platform-label span").forEach((letter, index) => {
        animations.push(letter.animate(letterFrames, { ...timing, delay: delay + index * 45 }));
      });
    });
  };

  syncMotion();
  reducedMotion.addEventListener("change", syncMotion);
}
