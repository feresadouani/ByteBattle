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
      initCounters();
      if (typeof bootstrap !== 'undefined') {
        document.querySelectorAll('[data-bs-toggle="dropdown"]').forEach(function(el) {
          if (!el._dropdown) try { new bootstrap.Dropdown(el); } catch (_) {}
        });
      }
      if (typeof flatpickr !== 'undefined') {
        document.querySelectorAll('[data-provider="flatpickr"]').forEach(function(el) {
          if (!el._flatpickr) {
            var opts = { disableMobile: true, defaultDate: 'today' };
            var fmt = el.getAttribute('data-date-format');
            if (fmt) opts.dateFormat = fmt;
            if (el.getAttribute('data-inline-date') === 'true') opts.inline = true;
            flatpickr(el, opts);
          }
        });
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
