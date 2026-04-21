/**
 * SPA init: run Paces app initialization when scripts load dynamically.
 * App.js listens for DOMContentLoaded which has already fired in SPA context.
 */
(function() {
  function formatCounter(val) {
    return val % 1 === 0 ? val.toLocaleString() : val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function initCounters() {
    var els = document.querySelectorAll('[data-target]:not([data-animated])');
    var io = new IntersectionObserver(function(entries, observer) {
      entries.forEach(function(entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        if (el.getAttribute('data-animated')) return;
        var target = el.getAttribute('data-target');
        if (!target) return;
        el.setAttribute('data-animated', '1');
        observer.unobserve(el);
        target = target.replace(/,/g, '');
        var goal = parseFloat(target);
        var current = 0;
        var step = Number.isInteger(goal) ? Math.max(1, Math.floor(goal / 25)) : goal / 25;
        function tick() {
          if (current < goal) {
            current = Math.min(current + step, goal);
            el.textContent = formatCounter(current);
            requestAnimationFrame(tick);
          } else {
            el.textContent = formatCounter(goal);
          }
        }
        tick();
      });
    }, { threshold: 0.1 });
    els.forEach(function(el) { io.observe(el); });
  }
  function runInit() {
    try {
      // Re-init lightweight widgets (counters, dropdowns, date pickers)
      initCounters();
      if (typeof bootstrap !== 'undefined') {
        document.querySelectorAll('[data-bs-toggle="dropdown"]').forEach(function (el) {
          if (el._dropdown) return;
          try {
            new bootstrap.Dropdown(el);
            el._dropdown = true;
          } catch (_) {}
        });
      }
      if (typeof flatpickr !== 'undefined') {
        document.querySelectorAll('[data-provider="flatpickr"]').forEach(function (el) {
          if (!el._flatpickr) {
            var opts = { disableMobile: true, defaultDate: 'today' };
            var fmt = el.getAttribute('data-date-format');
            if (fmt) opts.dateFormat = fmt;
            if (el.getAttribute('data-inline-date') === 'true') opts.inline = true;
            flatpickr(el, opts);
          }
        });
      }

      // In SPA mode, DOMContentLoaded has already fired when app.js is loaded.
      // Manually bootstrap the admin layout so sidenav toggle, layout customizer,
      // and i18n all work (including sidebar open/close on mobile).
      // We allow this to run multiple times so that newly mounted React content
      // (sidenav toggle button, dropdowns, etc.) always get their listeners.
      try {
        // Note: app.js defines these classes with `class App {}`, `class LayoutCustomizer {}`, etc.
        // They are available as global identifiers, not as window.App/window.LayoutCustomizer.
        if (typeof App !== 'undefined') {
          var app = new App();
          app.init();
        }
        if (typeof Plugins !== 'undefined') {
          var plugins = new Plugins();
          plugins.init();
        }
        var layoutCustomizer = null;
        if (typeof LayoutCustomizer !== 'undefined') {
          layoutCustomizer = new LayoutCustomizer();
          window.__dashboardLayoutCustomizer = layoutCustomizer;
          layoutCustomizer.init();
        }
        /* I18nManager désactivé : évite "Translation load error" (fichiers JSON absents en SPA) */
      } catch (e) {
        console.warn('Dashboard app bootstrap error:', e);
      }
    } catch (e) {
      console.warn('SPA init:', e);
    }
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', runInit);
  } else {
    setTimeout(runInit, 150);
  }
  window.runDashboardInit = runInit;
})();
