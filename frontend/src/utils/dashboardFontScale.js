const STORAGE_KEY = "dashboard_font_step";
export const MAX_DASHBOARD_FONT_STEP = 2;
const MIN_STEP = 0;

function clampStep(n) {
  const v = Number(n);
  if (!Number.isFinite(v)) return MIN_STEP;
  return Math.min(Math.max(v, MIN_STEP), MAX_DASHBOARD_FONT_STEP);
}

export function getDashboardFontStep() {
  if (typeof window === "undefined") return MIN_STEP;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw == null) return MIN_STEP;
    return clampStep(parseInt(raw, 10));
  } catch {
    return MIN_STEP;
  }
}

export function setDashboardFontStep(step) {
  const s = clampStep(step);
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-dashboard-font-step", String(s));
  }
  try {
    localStorage.setItem(STORAGE_KEY, String(s));
  } catch {
    // ignore
  }
  return s;
}

export function bumpDashboardFontStep(delta) {
  return setDashboardFontStep(getDashboardFontStep() + delta);
}

export function initDashboardFontStepFromStorage() {
  return setDashboardFontStep(getDashboardFontStep());
}

export function clearDashboardFontStepAttribute() {
  if (typeof document !== "undefined") {
    document.documentElement.removeAttribute("data-dashboard-font-step");
  }
}
