const entryEffects = {
  fade: "페이드",
  dissolve: "교차 페이드",
  slide: "가로 슬라이드",
  rise: "세로 슬라이드",
  zoom: "확대",
  wipe: "와이프",
  none: "즉시 전환",
};

const entryEasings = {
  smooth: "ease-in-out",
  out: "cubic-bezier(.16,1,.3,1)",
  linear: "linear",
};

function entrySettings(values = {}) {
  function number(value, fallback, min, max) {
    const parsed = Number(value);
    return value == null || !Number.isFinite(parsed) ? fallback : Math.min(max, Math.max(min, parsed));
  }
  return {
    effect: Object.hasOwn(entryEffects, values.effect) ? values.effect : "fade",
    easing: Object.hasOwn(entryEasings, values.easing) ? values.easing : "smooth",
    duration: number(values.duration, 430, 100, 2000),
    distance: number(values.distance, 12, 0, 40),
  };
}

function entryKeyframes(effect, entering, distance) {
  const rest = { opacity: 1, transform: "none", clipPath: "inset(0)" };
  let shifted = { ...rest, opacity: 0 };
  const signedDistance = entering ? distance : -distance;
  if (effect === "slide") shifted.transform = `translateX(${signedDistance}%)`;
  if (effect === "rise") shifted.transform = `translateY(${signedDistance}%)`;
  if (effect === "zoom") shifted.transform = `scale(${1 + (entering ? -1 : 1) * distance / 100})`;
  if (effect === "wipe") shifted = { ...rest, clipPath: entering ? "inset(0 100% 0 0)" : "inset(0 0 0 100%)" };
  return entering ? [shifted, rest] : [rest, shifted];
}
