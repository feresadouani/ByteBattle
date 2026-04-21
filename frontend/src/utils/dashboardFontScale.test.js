import {
  MAX_DASHBOARD_FONT_STEP,
  getDashboardFontStep,
  setDashboardFontStep,
  bumpDashboardFontStep,
  initDashboardFontStepFromStorage,
  clearDashboardFontStepAttribute,
} from './dashboardFontScale';

describe('dashboardFontScale utils', () => {
  beforeEach(() => {
    localStorage.clear();
    clearDashboardFontStepAttribute();
  });

  it('returns default step when nothing is in storage', () => {
    expect(getDashboardFontStep()).toBe(0);
  });

  it('clamps step value and persists it to document + localStorage', () => {
    const value = setDashboardFontStep(MAX_DASHBOARD_FONT_STEP + 99);

    expect(value).toBe(MAX_DASHBOARD_FONT_STEP);
    expect(document.documentElement.getAttribute('data-dashboard-font-step')).toBe(
      String(MAX_DASHBOARD_FONT_STEP),
    );
    expect(localStorage.getItem('dashboard_font_step')).toBe(String(MAX_DASHBOARD_FONT_STEP));
  });

  it('bumps existing stored step and re-applies value on init', () => {
    localStorage.setItem('dashboard_font_step', '1');

    const bumped = bumpDashboardFontStep(1);
    expect(bumped).toBe(2);

    localStorage.setItem('dashboard_font_step', '2');
    const initialized = initDashboardFontStepFromStorage();
    expect(initialized).toBe(2);
    expect(document.documentElement.getAttribute('data-dashboard-font-step')).toBe('2');
  });
});

