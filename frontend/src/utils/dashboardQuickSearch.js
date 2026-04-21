/** Nom enregistré auprès de CSS.highlights — doit correspondre au ::highlight() dans Dashboard.css */
const HIGHLIGHT_NAME = "dashboard-quick-search";
const FALLBACK_CLASS = "dashboard-quick-search-fallback";

/** Garde les Range pour scroll (API Highlight n’expose pas la liste de façon portable). */
let storedRanges = [];

function isInsideHiddenSubtree(el) {
  if (typeof window === "undefined" || !el) return true;
  let cur = el.nodeType === Node.ELEMENT_NODE ? el : el.parentElement;
  while (cur) {
    const st = window.getComputedStyle(cur);
    if (st.display === "none" || st.visibility === "hidden") return true;
    cur = cur.parentElement;
  }
  return false;
}

/**
 * Retire surlignages (API native + fallback).
 */
export function clearDashboardQuickSearch() {
  if (typeof document === "undefined") return;
  storedRanges = [];
  try {
    if (typeof CSS !== "undefined" && CSS.highlights && typeof CSS.highlights.delete === "function") {
      CSS.highlights.delete(HIGHLIGHT_NAME);
    }
  } catch {
    /* ignore */
  }
  document.querySelectorAll(`.${FALLBACK_CLASS}`).forEach((el) => {
    el.classList.remove(FALLBACK_CLASS);
  });
}

function rangesForTextNode(textNode, needle) {
  const ranges = [];
  if (!needle || !textNode.nodeValue) return ranges;
  const text = textNode.nodeValue;
  const lower = text.toLowerCase();
  const nl = needle.toLowerCase();
  const len = needle.length;
  let idx = lower.indexOf(nl);
  while (idx !== -1) {
    const r = document.createRange();
    r.setStart(textNode, idx);
    r.setEnd(textNode, idx + len);
    ranges.push(r);
    idx = lower.indexOf(nl, idx + len);
  }
  return ranges;
}

function collectHighlightRanges(roots, needle, maxRanges) {
  const ql = needle.toLowerCase();
  const ranges = [];

  const acceptNode = (node) => {
    if (!node.nodeValue || !node.nodeValue.toLowerCase().includes(ql)) {
      return NodeFilter.FILTER_REJECT;
    }
    const p = node.parentElement;
    if (!p) return NodeFilter.FILTER_REJECT;
    if (p.closest("script, style, noscript")) return NodeFilter.FILTER_REJECT;
    const tag = p.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
      return NodeFilter.FILTER_REJECT;
    }
    if (isInsideHiddenSubtree(p)) return NodeFilter.FILTER_REJECT;
    return NodeFilter.FILTER_ACCEPT;
  };

  for (const root of roots) {
    if (!root || ranges.length >= maxRanges) break;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode });
    let n;
    while ((n = walker.nextNode()) && ranges.length < maxRanges) {
      for (const r of rangesForTextNode(n, needle)) {
        if (ranges.length >= maxRanges) break;
        ranges.push(r);
      }
    }
  }
  return ranges;
}

function tryApplyCssCustomHighlight(ranges) {
  if (!ranges.length) return false;
  try {
    if (typeof Highlight === "undefined") return false;
    if (typeof CSS === "undefined" || !CSS.highlights || typeof CSS.highlights.set !== "function") {
      return false;
    }
    CSS.highlights.set(HIGHLIGHT_NAME, new Highlight(...ranges));
    return true;
  } catch {
    return false;
  }
}

/**
 * Repli : classe sur le parent du texte (ne modifie pas la structure → compatible React).
 */
function applyFallbackParentGlow(ranges) {
  const seen = new Set();
  let count = 0;
  const max = 60;
  for (const r of ranges) {
    if (count >= max) break;
    const sc = r.startContainer;
    const el = sc.nodeType === Node.TEXT_NODE ? sc.parentElement : sc;
    if (!el || seen.has(el)) continue;
    seen.add(el);
    el.classList.add(FALLBACK_CLASS);
    count += 1;
  }
}

/**
 * Surlignage du texte via Range, uniquement dans la zone principale (sidebar inchangée).
 * @param {string} query
 */
export function applyDashboardQuickSearch(query) {
  if (typeof document === "undefined") return;
  const raw = query.trim();

  clearDashboardQuickSearch();
  if (!raw) return;

  const main = document.getElementById("dashboard-main");
  const roots = [main].filter(Boolean);

  storedRanges = collectHighlightRanges(roots, raw, 120);

  if (!tryApplyCssCustomHighlight(storedRanges)) {
    applyFallbackParentGlow(storedRanges);
  }
}

/**
 * Défile jusqu’au premier match (zone principale en priorité).
 */
export function scrollToFirstDashboardSearchHit() {
  if (typeof document === "undefined" || !storedRanges.length) return;

  const inMain = storedRanges.find((r) => {
    const el = r.startContainer.nodeType === Node.TEXT_NODE ? r.startContainer.parentElement : r.startContainer;
    return el && document.getElementById("dashboard-main")?.contains(el);
  });
  const r = inMain || storedRanges[0];

  try {
    const el = r.startContainer.nodeType === Node.TEXT_NODE ? r.startContainer.parentElement : r.startContainer;
    el?.scrollIntoView({ block: "center", behavior: "smooth" });
  } catch {
    /* Range peut être invalide après un rendu React */
  }
}
