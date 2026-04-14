import { useCallback, useEffect, useId, useRef, useState } from "react";
import {
  getDashboardFontStep,
  initDashboardFontStepFromStorage,
  MAX_DASHBOARD_FONT_STEP,
  setDashboardFontStep,
} from "../utils/dashboardFontScale";

const STEP_LABELS = ["Taille normale", "Taille moyenne", "Grande taille"];

/**
 * Icône qui ouvre un menu avec la barre (curseur) de taille du texte.
 * @param {{ variant?: "topbar" | "inline" }} props
 */
export default function DashboardTextSizeControls({ variant = "topbar" }) {
  const inputId = useId();
  const wrapRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(() =>
    typeof window !== "undefined" ? getDashboardFontStep() : 0,
  );

  useEffect(() => {
    initDashboardFontStepFromStorage();
    setStep(getDashboardFontStep());
  }, []);

  useEffect(() => {
    if (!open) return;
    const onDocMouseDown = (e) => {
      const el = wrapRef.current;
      if (!el || el.contains(e.target)) return;
      setOpen(false);
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDocMouseDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocMouseDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const onChange = useCallback((e) => {
    const v = parseInt(e.target.value, 10);
    const n = setDashboardFontStep(Number.isFinite(v) ? v : 0);
    setStep(n);
  }, []);

  const toggle = useCallback(() => {
    setOpen((o) => !o);
  }, []);

  const triggerClass =
    variant === "topbar"
      ? "topbar-link dashboard-text-size-trigger"
      : "btn btn-sm btn-outline-secondary dashboard-text-size-trigger";

  const wrapClass =
    variant === "topbar"
      ? "dashboard-text-size-controls dashboard-text-size-controls--topbar"
      : "dashboard-text-size-controls dashboard-text-size-controls--inline";

  return (
    <div
      ref={wrapRef}
      className={`${wrapClass} dashboard-text-size-dropdown position-relative d-inline-flex`}
    >
      <button
        type="button"
        className={triggerClass}
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-controls={`${inputId}-panel`}
        title="Taille du texte (accessibilité)"
      >
        <i
          className={`ti ti-accessible ${variant === "topbar" ? "topbar-link-icon" : "fs-5"}`}
          aria-hidden
        />
        <span className="visually-hidden">Ouvrir le réglage de taille du texte</span>
      </button>

      <div
        id={`${inputId}-panel`}
        hidden={!open}
        className={`dropdown-menu dashboard-text-size-dropdown-panel p-3 shadow ${
          open ? "show" : ""
        }`}
        role="dialog"
        aria-label="Taille du texte du tableau de bord"
        aria-hidden={!open}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <label htmlFor={inputId} className="form-label small mb-2 d-block text-body">
          Taille du texte
        </label>
        <div className="dashboard-text-size-row d-flex align-items-center gap-2">
          <span
            className="dashboard-text-size-marker dashboard-text-size-marker--sm"
            aria-hidden
          >
            A
          </span>
          <input
            id={inputId}
            type="range"
            className="form-range dashboard-text-size-range my-0 flex-grow-1"
            min={0}
            max={MAX_DASHBOARD_FONT_STEP}
            step={1}
            value={step}
            onChange={onChange}
            aria-valuetext={STEP_LABELS[step]}
          />
          <span
            className="dashboard-text-size-marker dashboard-text-size-marker--lg"
            aria-hidden
          >
            A
          </span>
        </div>
        <p className="dashboard-text-size-legend small text-muted mb-0 mt-2">
          Petit · Moyen · Grand
        </p>
        <span className="visually-hidden" aria-live="polite">
          {STEP_LABELS[step]}
        </span>
      </div>
    </div>
  );
}
