const get = (id) => document.getElementById(id);
const landing = get("landing");
const stage = get("stage");
const motionNext = get("motion-next");
const specimen = get("specimen");
const specimenName = get("specimen-name");
const specimenGrid = get("specimen-grid");
const layout = document.querySelector(".layout");
const homeMark = get("home-mark");
const closeSidebar = get("collapse");
const openSidebar = get("expand");
const typeNavigation = get("type-navigation");
const glyphSize = get("glyph-size");
const themeToggle = get("theme-toggle");
const specimenModeToggle = get("specimen-mode-toggle");
const colorReset = get("specimen-color-reset");
const ink = get("specimen-ink");
const paper = get("specimen-paper");
const guide = get("motion-guide");
const sortButton = get("sort-by");
const typeList = get("type-list");
const sortLabels = { labelAuthor: "이름", name: "서체명" };
let sortKey = "labelAuthor";
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const query = new URLSearchParams(location.search);
const isLabPreview = query.has("transition-preview") && window.parent !== window;
let entry = entrySettings(Object.fromEntries(query));
const pointer = { x: 0.5, y: 0.5, strength: 0, active: false };

let current = 0;
let elapsed = 0;
let transitionAt = 0;
let transitionDuration = 1.45;
let previousPositions = [];
let positions = [];
let isHome = true;
let fading = false;
let width = 0;
let height = 0;
let frame = null;
let lastTime = null;
let activeRow = null;
let activeFace = null;

const svgNamespace = "http://www.w3.org/2000/svg";
function svgElement(tag, attributes = {}) {
  const node = document.createElementNS(svgNamespace, tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  return node;
}

const outlineLibrary = svgElement("svg", { class: "outline-library", "aria-hidden": "true" });
const outlineDefs = svgElement("defs");
const mountedOutlines = new Set();
outlineLibrary.append(outlineDefs);
document.body.append(outlineLibrary);

function outlineUse(setId, char) {
  const [frame, , markup] = studentGlyphs[setId][char];
  const [width, height] = frame;
  const id = `${setId}-${char.charCodeAt(0)}`;
  if (!mountedOutlines.has(id)) {
    const symbol = svgElement("symbol", { id, viewBox: `0 0 ${width} ${height}`, fill: "currentColor" });
    symbol.innerHTML = markup;
    outlineDefs.append(symbol);
    mountedOutlines.add(id);
  }
  return svgElement("use", { href: `#${id}`, width, height });
}

function artboardGlyph(setId, char) {
  const [[, height], [left, , width]] = studentGlyphs[setId][char];
  // Crop only horizontally so the original vertical scale and alignment stay intact.
  const svg = svgElement("svg", {
    class: "artboard-glyph", viewBox: `${left} 0 ${width} ${height}`, role: "img", "aria-label": char,
  });
  svg.append(outlineUse(setId, char));
  return svg;
}

// Optical corrections in units of a 1000-unit artboard, applied only to composed titles.
const titleInkAdjustments = {
  Minerva: { M: 7.5 },
  Rhombuxel: { b: -3, e: -3, m: 5.5, o: 4, u: 4, x: -6 },
  "KH Myeongjo": { M: 3.5, j: -2 },
};
const titlePairSpacing = {
  Minerva: { Mi: 52 },
  "Track 9": { Tr: -1450, ra: -430, ac: -145, ck: -495, k9: -55 },
  "Oval Type": { Ov: -7, va: 27, al: 26, lT: 205, Ty: -175, pe: 27 },
};
const titleMetrics = {
  "Oval Type": { scale: 1.28, baselineOffset: ".0153em" },
};

function adjustTitleInk(face, char, use, radius) {
  const id = `${face.id}-${char.charCodeAt(0)}-title-ink`;
  if (!mountedOutlines.has(id)) {
    const filter = svgElement("filter", { id, x: "-30%", y: "-30%", width: "160%", height: "160%" });
    filter.append(svgElement("feMorphology", {
      in: "SourceGraphic", operator: radius > 0 ? "dilate" : "erode", radius: Math.abs(radius),
    }));
    outlineDefs.append(filter);
    mountedOutlines.add(id);
  }
  use.setAttribute("filter", `url(#${id})`);
}

function outlineLine(face, letters, className, tracking, { isTitle = false, setId = face.id } = {}) {
  const svg = svgElement("svg", { class: className, "aria-hidden": "true" });
  const inkAdjustments = isTitle ? titleInkAdjustments[face.name] : undefined;
  const alignBaseline = isTitle && face.name === "Minerva";
  const pairSpacing = isTitle ? titlePairSpacing[face.name] : undefined;
  let x = 0;
  let top = Infinity;
  let bottom = -Infinity;
  let previous = "";
  let wordGap = 0;
  for (const char of letters) {
    const asset = studentGlyphs[setId][char];
    if (!asset) {
      wordGap += 235;
      continue;
    }
    const [[, pageHeight], [left, y, width, height]] = asset;
    const scale = 1000 / pageHeight;
    if (previous) x += pairSpacing?.[previous + char] ?? (tracking + wordGap);
    const inkRadius = (inkAdjustments?.[char] ?? 0) / scale;
    const padding = Math.max(0, inkRadius) * 1.5;
    const lineY = alignBaseline ? -(height + Math.max(0, inkRadius)) * scale : y * scale;
    const viewport = svgElement("svg", {
      x: x - padding * scale, y: lineY - padding * scale,
      width: (width + 2 * padding) * scale, height: (height + 2 * padding) * scale,
      viewBox: `${left - padding} ${y - padding} ${width + 2 * padding} ${height + 2 * padding}`,
    });
    const use = outlineUse(setId, char);
    if (inkRadius) adjustTitleInk(face, char, use, inkRadius);
    viewport.append(use);
    svg.append(viewport);
    x += width * scale;
    top = Math.min(top, lineY - padding * scale);
    bottom = Math.max(bottom, lineY + (height + padding) * scale);
    previous = char;
    wordGap = 0;
  }
  const horizontalPad = inkAdjustments ? 13 : 0;
  const width = x + horizontalPad * 2;
  const height = bottom - top;
  svg.setAttribute("viewBox", `${-horizontalPad} ${top} ${width} ${height}`);
  svg.style.setProperty("--outline-ratio", width / height);
  return svg;
}

function outlineTitle(face, className) {
  const title = outlineLine(face, face.name, className, 36, { isTitle: true });
  const metrics = titleMetrics[face.name];
  if (metrics) {
    title.style.setProperty("--title-scale", metrics.scale);
    title.style.setProperty("--title-baseline-offset", metrics.baselineOffset);
  }
  return title;
}

function updateSpecimenGrid() {
  const columns = 18 - glyphSize.valueAsNumber;
  const grid = document.createDocumentFragment();
  const setIds = activeFace ? [activeFace.id, ...activeFace.alternateIds] : [];
  for (const [index, setId] of setIds.entries()) {
    const set = document.createElement("div");
    set.className = "specimen-set";
    set.setAttribute("role", "group");
    set.setAttribute("aria-label", `글리프 세트 ${index + 1}`);
    for (const group of ["ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwxyz", "1234567890"]) {
      for (let start = 0; start < group.length; start += columns) {
        const row = document.createElement("div");
        row.className = "specimen-row";
        for (const letter of group.slice(start, start + columns).padEnd(columns)) {
          const cell = document.createElement("div");
          cell.className = "specimen-cell";
          if (letter !== " ") cell.append(artboardGlyph(setId, letter));
          row.append(cell);
        }
        set.append(row);
      }
    }
    grid.append(set);
  }
  specimen.style.setProperty("--spec-columns", columns);
  specimenGrid.replaceChildren(grid);
  glyphSize.setAttribute("aria-valuetext", `한 줄에 ${columns}열`);
}
updateSpecimenGrid();
glyphSize.addEventListener("input", updateSpecimenGrid);

function updateSpecimenColors() {
  specimen.style.setProperty("--spec-ink", ink.value);
  specimen.style.setProperty("--spec-paper", paper.value);
  get("ink-value").textContent = ink.value.toUpperCase();
  get("paper-value").textContent = paper.value.toUpperCase();
  colorReset.hidden = layout.dataset.dark !== "true"
    && ink.value === "#000000" && paper.value === "#ffffff";
}

function resetSpecimenColors(animate = false) {
  specimen.classList.toggle("is-changing-colors", animate);
  const dark = layout.dataset.dark === "true";
  ink.value = dark ? "#ffffff" : "#000000";
  paper.value = dark ? "#000000" : "#ffffff";
  updateSpecimenColors();
}

function setDisplayMode(dark) {
  layout.dataset.dark = String(dark);
  themeToggle.setAttribute("aria-pressed", String(dark));
  specimenModeToggle.setAttribute("aria-pressed", String(dark));
  resetSpecimenColors(true);
}

function toggleDisplayMode() {
  setDisplayMode(layout.dataset.dark !== "true");
}

let themeRotation = 0;
let previewThemeRotation = 0;
function showThemeRotation(rotation) {
  previewThemeRotation = rotation;
  themeToggle.style.setProperty("--theme-rotation", `${rotation}deg`);
}
themeToggle.addEventListener("pointerenter", (event) => {
  if (event.pointerType !== "touch" && !reducedMotion.matches) showThemeRotation(themeRotation + 45);
});
themeToggle.addEventListener("pointerleave", () => showThemeRotation(themeRotation));
themeToggle.addEventListener("click", () => {
  themeRotation = previewThemeRotation;
  toggleDisplayMode();
});
specimenModeToggle.addEventListener("click", toggleDisplayMode);
colorReset.addEventListener("click", () => {
  setDisplayMode(false);
  specimenModeToggle.focus({ preventScroll: true });
});
for (const input of [ink, paper]) {
  input.addEventListener("input", () => {
    specimen.classList.add("is-changing-colors");
    updateSpecimenColors();
  });
}

async function swapView(hide, show, update, settings = entrySettings()) {
  if (fading) return;
  fading = true;
  hide.inert = true;
  const { effect, duration, easing, distance } = settings;
  const moving = !reducedMotion.matches && effect !== "none";
  const overlap = moving && ["dissolve", "slide", "rise", "wipe"].includes(effect);
  const animateView = (element, entering, interval) => {
    if (!moving) return;
    return element.animate(entryKeyframes(effect, entering, distance), {
      duration: interval, easing: entryEasings[easing], fill: "both",
    });
  };
  const finishOutgoing = (animation) => {
    hide.hidden = true;
    animation?.cancel();
    hide.inert = false;
  };
  const outgoing = animateView(hide, false, overlap ? duration : duration * 16 / 43);
  if (!overlap) {
    await outgoing?.finished;
    finishOutgoing(outgoing);
  }
  show.hidden = false;
  show.inert = true;
  update();
  const incoming = animateView(show, true, overlap ? duration : duration * 27 / 43);
  await incoming?.finished;
  if (overlap) finishOutgoing(outgoing);
  incoming?.cancel();
  show.inert = false;
  fading = false;
  if (isHome) (openSidebar.inert ? closeSidebar : openSidebar).focus({ preventScroll: true });
  else specimenName.focus({ preventScroll: true });
}

async function showSpecimen(face, row) {
  if (fading) return;
  const updateSpecimen = () => {
    resetSpecimenColors();
    activeRow?.removeAttribute("aria-current");
    activeRow = row;
    row.setAttribute("aria-current", "page");
    activeFace = face;
    const heading = document.createElement("span");
    heading.className = "sr-only";
    heading.textContent = face.name;
    specimenName.replaceChildren(heading, outlineTitle(face, "specimen-title-art"));
    get("specimen-credit").textContent = face.author;
    get("specimen-description").textContent = face.description || "—";
    const email = get("specimen-email");
    email.hidden = !face.email;
    email.textContent = face.email || "";
    const social = get("specimen-social");
    const handle = face.social || "";
    social.hidden = !handle;
    if (handle.startsWith("@")) {
      const prefix = document.createElement("span");
      prefix.className = "specimen-social-prefix";
      prefix.textContent = "@";
      social.replaceChildren(prefix, handle.slice(1));
    } else {
      social.textContent = handle;
    }
    updateSpecimenGrid();
    specimen.scrollTop = 0;
  };
  if (!isHome) {
    if (activeRow === row) {
      specimenName.focus({ preventScroll: true });
      return;
    }
    if (reducedMotion.matches || entry.effect === "none") {
      updateSpecimen();
      specimenName.focus({ preventScroll: true });
      return;
    }
    const outgoing = specimen.cloneNode(true);
    outgoing.removeAttribute("id");
    outgoing.removeAttribute("aria-labelledby");
    outgoing.querySelectorAll("[id]").forEach((element) => element.removeAttribute("id"));
    outgoing.setAttribute("aria-hidden", "true");
    outgoing.inert = true;
    specimen.before(outgoing);
    outgoing.scrollTop = specimen.scrollTop;
    specimen.hidden = true;
    try {
      await swapView(outgoing, specimen, updateSpecimen, entry);
    } finally {
      outgoing.remove();
    }
    return;
  }
  return swapView(landing, specimen, () => {
    isHome = false;
    homeMark.setAttribute("aria-label", "서울대학교 로고 · 메인 화면으로 이동");
    layout.classList.add("is-showing-specimen");
    pointer.active = false;
    pointer.strength = 0;
    stopFrame();
    updateSpecimen();
  }, entry);
}

const rows = typefaces.map((face) => {
  const row = document.createElement("button");
  row.type = "button";
  row.className = "type-row";
  const name = document.createElement("span");
  name.className = "sr-only";
  name.textContent = face.name;
  const credit = document.createElement("span");
  credit.className = "type-row-credit";
  credit.textContent = face.labelAuthor;
  row.append(name, outlineTitle(face, "type-row-art"), credit);

  // Let a quick pass show the fade-in before starting the fade-out.
  let releaseHover;
  let showHoverUntil = 0;
  row.addEventListener("pointerenter", (event) => {
    if (event.pointerType === "touch" || reducedMotion.matches) return;
    clearTimeout(releaseHover);
    row.classList.add("is-hovered");
    showHoverUntil = performance.now() + 240;
  });
  row.addEventListener("pointerleave", (event) => {
    if (event.pointerType === "touch" || !row.classList.contains("is-hovered")) return;
    releaseHover = setTimeout(() => row.classList.remove("is-hovered"),
      Math.max(0, showHoverUntil - performance.now()));
  });
  row.addEventListener("click", () => showSpecimen(face, row));
  return row;
});

typeList.addEventListener("wheel", (event) => {
  const deltaMode = event.deltaMode;
  const { deltaX, deltaY, wheelDeltaY } = event;
  if (event.ctrlKey || event.metaKey || event.shiftKey || !event.cancelable
    || !deltaY || Math.abs(deltaX) > Math.abs(deltaY)
    || typeList.scrollHeight <= typeList.clientHeight) return;

  // Chromium and WebKit can report notched wheels in pixels with a 120-unit tick.
  const notched = deltaMode !== WheelEvent.DOM_DELTA_PIXEL || deltaY % 120 === 0
    || (wheelDeltaY && wheelDeltaY % 120 === 0);
  if (!notched) return;

  event.preventDefault();
  const top = typeList.getBoundingClientRect().top + typeList.clientTop;
  const offsets = Array.from(typeList.children, row => row.getBoundingClientRect().top - top);
  const offset = deltaY > 0 ? offsets.find(y => y > 1) : offsets.findLast(y => y < -1);
  if (offset !== undefined) typeList.scrollTop += offset;
}, { passive: false });

const landingSamples = typefaces.map((face, index) => ({ face, index, setId: face.id }));
const minervaIndex = typefaces.findIndex((face) => face.name === "Minerva");
if (minervaIndex !== -1) {
  const face = typefaces[minervaIndex];
  if (face.alternateIds.length) {
    const distantSlot = (minervaIndex + Math.floor(landingSamples.length / 2) + 2) % landingSamples.length;
    landingSamples.splice(distantSlot, 0, { face, index: minervaIndex, setId: face.alternateIds[0] });
  }
}
const minervaSlots = landingSamples.flatMap(({ face }, index) => face.name === "Minerva" ? [index] : []);
const glyphs = landingSamples.map(({ face, index, setId }) => {
  const glyph = document.createElement("button");
  glyph.type = "button";
  glyph.className = "glyph";
  glyph.append(outlineLine(face, "Aa", "glyph-ink", 54, { setId }));
  const label = `${face.name} 서체 표본`;
  glyph.setAttribute("aria-label", face.name === "Minerva" && face.alternateIds.length
    ? `${label} ${setId === face.id ? 1 : 2}` : label);
  glyph.tabIndex = -1;
  glyph.addEventListener("click", () => showSpecimen(face, rows[index]));
  return glyph;
});
stage.append(...glyphs);

const sortCollator = new Intl.Collator("ko", { numeric: true, sensitivity: "base" });
function sortTypeList() {
  const items = typefaces.map((face, index) => ({ face, row: rows[index] }));
  items.sort((a, b) => sortCollator.compare(a.face[sortKey], b.face[sortKey])
    || sortCollator.compare(a.face.name, b.face.name));
  typeList.append(...items.map(({ row }) => row));
  typeList.scrollTo(0, 0);
  get("sort-label").textContent = sortLabels[sortKey];
}
sortTypeList();
let sorting = false;
sortButton.addEventListener("click", async () => {
  if (sorting) return;
  sorting = true;
  const targets = [get("sort-label"), typeList];
  const animate = (from, to, duration) => reducedMotion.matches ? [] : targets.map(
    (element) => element.animate([{ opacity: from }, { opacity: to }], { duration, easing: "ease-in-out", fill: "both" })
  );
  const outgoing = animate(1, 0, 135);
  await Promise.all(outgoing.map((animation) => animation.finished));
  sortKey = sortKey === "labelAuthor" ? "name" : "labelAuthor";
  sortTypeList();
  const incoming = animate(0, 1, 190);
  outgoing.forEach((animation) => animation.cancel());
  await Promise.all(incoming.map((animation) => animation.finished));
  incoming.forEach((animation) => animation.cancel());
  sorting = false;
});

function goHome() {
  if (isHome || fading) return;
  return swapView(specimen, landing, () => {
    resetSpecimenColors();
    isHome = true;
    homeMark.setAttribute("aria-label", "서울대학교 로고 · 페이지 새로고침");
    layout.classList.remove("is-showing-specimen");
    activeRow?.removeAttribute("aria-current");
    activeRow = null;
    measure();
    startFrame();
  });
}

const logoReloadKey = "type-exhibition:home-mark-hover";
function unlockHomeMarkHover() {
  homeMark.classList.remove("is-hover-locked");
  document.removeEventListener("pointermove", checkReloadedHomeMark);
}
function checkReloadedHomeMark(event) {
  if (!homeMark.contains(event.target)) unlockHomeMarkHover();
}
try {
  if (sessionStorage.getItem(logoReloadKey)) {
    sessionStorage.removeItem(logoReloadKey);
    homeMark.classList.add("is-hover-locked");
    document.addEventListener("pointermove", checkReloadedHomeMark);
  }
} catch {
  // Some browsers restrict storage when the exhibition is opened from disk.
}

let reloadingHome = false;
homeMark.addEventListener("pointerleave", unlockHomeMarkHover);
homeMark.addEventListener("click", async () => {
  if (fading || reloadingHome) return;
  homeMark.classList.add("is-hover-locked");
  if (!isHome) {
    goHome();
    return;
  }

  reloadingHome = true;
  const returnMotion = homeMark.querySelector("img").getAnimations();
  await Promise.allSettled(returnMotion.map((animation) => animation.finished));
  if (homeMark.matches(":hover")) {
    try {
      sessionStorage.setItem(logoReloadKey, "true");
    } catch {
      // The logo still reloads the page when session storage is unavailable.
    }
  }
  location.reload();
});
get("specimen-back").addEventListener("click", goHome);

function step(amount, manual = false) {
  previousPositions = reducedMotion.matches ? [] : positions;
  transitionDuration = manual ? 1.45 / 1.5 : 1.45;
  transitionAt = reducedMotion.matches ? transitionDuration : 0;
  elapsed = 0;
  current = (current + amount + motions.length) % motions.length;
  render();
}

landing.addEventListener("click", (event) => {
  if (isHome && !fading && (event.target === stage || event.target === motionNext)) step(1, true);
});

function render() {
  if (!isHome || !width || !height) return;
  const blend = ease(Math.min(1, transitionAt / transitionDuration));
  const mode = motions[current];
  stage.dataset.hover = String(!mode.pointer);
  const outline = mode.guide?.(elapsed, width, height);
  guide.hidden = !outline;
  if (outline) {
    guide.classList.toggle("is-line", outline.height === 0);
    guide.style.left = `${outline.x * 100}%`;
    guide.style.top = `${outline.y * 100}%`;
    guide.style.width = `${outline.width * 100}%`;
    guide.style.height = `${outline.height * 100}%`;
    guide.style.opacity = (0.65 * blend).toFixed(3);
  }
  positions = glyphs.map((glyph, i) => {
    const target = mode.sample(i, glyphs.length, elapsed, width, height, pointer);
    const origin = previousPositions[i];
    const size = origin ? mix(origin.size, target.size, blend) : target.size;
    const marginX = Math.min(0.49, (size * 0.85 + 2) / width);
    const marginY = Math.min(0.49, (size * 0.67 + 2) / height);
    const x = clamp(origin ? mix(origin.x, target.x, blend) : target.x, marginX, 1 - marginX);
    const y = clamp(origin ? mix(origin.y, target.y, blend) : target.y, marginY, 1 - marginY);
    const opacity = origin ? mix(origin.opacity, target.opacity ?? 1, blend) : target.opacity ?? 1;
    glyph.style.fontSize = `${size.toFixed(2)}px`;
    glyph.style.opacity = opacity.toFixed(3);
    glyph.style.zIndex = target.layer ?? 1;
    return { x, y, size, opacity };
  });
  const [first, second] = minervaSlots.map((slot) => positions[slot]);
  if (first && second) {
    const distance = Math.hypot((first.x - second.x) * width, (first.y - second.y) * height);
    const clearance = Math.min((first.size + second.size) * .95, width / 4);
    if (distance < clearance) {
      // Give the second sample room even when projected paths cross.
      const requiredX = Math.sqrt(clearance ** 2 - ((first.y - second.y) * height) ** 2) / width;
      const edge = Math.min(.49, (second.size * .85 + 2) / width);
      const sign = second.x < first.x ? -1 : 1;
      const x = first.x + sign * requiredX;
      second.x = x >= edge && x <= 1 - edge ? x : first.x - sign * requiredX;
    }
  }
  glyphs.forEach((glyph, i) => {
    const { x, y } = positions[i];
    glyph.style.transform = `translate3d(${(x * width).toFixed(2)}px,${(y * height).toFixed(2)}px,0) translate(-50%,-50%)`;
  });
  if (blend === 1) previousPositions = [];
}

function measure() {
  width = stage.clientWidth;
  height = stage.clientHeight;
  render();
}

function animate(time) {
  frame = null;
  const delta = lastTime === null ? 0 : Math.min(0.08, (time - lastTime) / 1000);
  lastTime = time;
  elapsed += delta;
  transitionAt += delta;
  pointer.strength = mix(pointer.strength, Number(pointer.active), 1 - Math.exp(-delta * 4));
  if (elapsed >= motions[current].duration) step(1);
  render();
  startFrame();
}

function startFrame() {
  if (!reducedMotion.matches && isHome && !document.hidden && frame === null) frame = requestAnimationFrame(animate);
}

function stopFrame() {
  if (frame !== null) cancelAnimationFrame(frame);
  frame = lastTime = null;
}

document.addEventListener("keydown", (event) => {
  if (event.defaultPrevented || event.isComposing || event.target.closest?.("input, textarea, select, [contenteditable]")) return;
  if (event.key === "Escape" && !isHome) goHome();
  if (!isHome || fading || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    if (!event.repeat) step(event.key === "ArrowLeft" ? -1 : 1, true);
  }
});
function setSidebarCollapsed(collapsed, event) {
  openSidebar.classList.toggle("is-fading-from-hover", !collapsed && openSidebar.matches(":hover"));
  layout.classList.toggle("is-collapsed", collapsed);
  typeNavigation.inert = collapsed;
  closeSidebar.inert = collapsed;
  openSidebar.inert = !collapsed;
  if (event.detail === 0) (collapsed ? openSidebar : closeSidebar).focus({ preventScroll: true });
  measure();
}
closeSidebar.addEventListener("click", (event) => setSidebarCollapsed(true, event));
openSidebar.addEventListener("click", (event) => setSidebarCollapsed(false, event));

if (isLabPreview) {
  let replaying = false;
  window.addEventListener("message", async (event) => {
    if (event.source !== window.parent || event.data?.type !== "specimen-transition") return;
    entry = entrySettings(event.data.settings ?? {});
    const index = typefaces.findIndex((face) => face.name === event.data.face);
    if (index === -1 || fading || replaying) return;
    replaying = true;
    try {
      if (!isHome) {
        await goHome();
        await new Promise((resolve) => setTimeout(resolve, 180));
      }
      await showSpecimen(typefaces[index], rows[index]);
    } finally {
      replaying = false;
    }
  });
}
stage.addEventListener("pointermove", (event) => {
  if (event.pointerType === "touch" || reducedMotion.matches) return;
  const rect = stage.getBoundingClientRect();
  pointer.x = (event.clientX - rect.left) / rect.width;
  pointer.y = (event.clientY - rect.top) / rect.height;
  pointer.active = true;
});
stage.addEventListener("pointerleave", () => { pointer.active = false; });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stopFrame();
  else startFrame();
});
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) {
    stopFrame();
    previousPositions = [];
    pointer.active = false;
    pointer.strength = 0;
    transitionAt = transitionDuration;
    render();
  } else startFrame();
});

new ResizeObserver(measure).observe(stage);
transitionAt = transitionDuration;
measure();
startFrame();
