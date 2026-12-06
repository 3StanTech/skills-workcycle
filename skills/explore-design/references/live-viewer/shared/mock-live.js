// Mock side of the live-viewer contract (explore-design live-viewer template).
// Load after shared/viewer-config.js, as a classic script, then call (any time, also from a
// deferred script after it has started on its own)
//   MockLive.init({ apply: { accent: (v) => { ... }, menu: (v) => { ... } } });
// Every applied key is mirrored first on <html data-KEY="value">, so CSS can style from it and
// the sandbox test can read it; the handler (optional) does the rest.
//
// State arrives three ways: URL params at load, {type:'mock-set', values} messages from the
// viewer that frames this page, and MockLive.set() from the docked sheet or the mock's own
// controls. MockLive.onChange(fn) hears every change (the docked sheet uses it to stay in step).
//
// Dock: the viewer always adds dock=0, which marks <html data-dock="0"> (in-mock review controls
// carry data-review-dock and are hidden by the template CSS rule). Without a dock param (the mock
// opened on its own, as in Lavish) shared/options-sheet.js docks its sheet itself.
//
// Framing-page protocol (the template viewer needs none of it; a custom framing page may use it):
//   - mock-nav {mock, page, nav}: posted once the page has started, so a link followed inside
//     the frame updates the framing page's pick.
//   - Ready handshake: a framing page that adds ?reviewNav=<token> gets {type:'mock-ready', mock,
//     page, nav} instead, only after the page called MockLive.homeReady() (after its own
//     initialization and first layout), every configured value the URL names has applied, and no
//     script error or handler failure happened during startup. A page that never calls
//     homeReady() never announces itself under reviewNav (MockLive.handshake() reports the state).
//     mock-set messages must then carry the same nav. A link followed inside the frame does not
//     carry reviewNav: the new page posts mock-nav, and the framing page issues a new token if it
//     wants a handshake for it.
//   - Newest pick wins: MockLive.set() inside a page framed with dock=0 posts {type:'mock-changed',
//     mock, page, nav, values, at}; a framing page that sends `at` (time per key) with its mock-set
//     never overwrites a newer pick, its own or the page's. A docked page posts nothing.
//
// Links: page links on this server (.html) keep their own relative path and gain the current
// values and dock state, so a page change inside the frame keeps the setup; links to other sites
// open a new tab (the sandbox allows pop-ups that escape it).
// Page: each mock declares <html data-mock="a" data-page="home">; Lavish serves an opened page as
// index.html, so the file name cannot tell which page it is. Presets: ?preset=<id> (or ?bg=).
//
// No storage, no fetch(), no module syntax: Lavish runs this page at an opaque origin.
(function () {
  'use strict';
  // A missing list (options or states) counts as empty; each is kept on its own.
  const raw = window.VIEWER_CONFIG && typeof window.VIEWER_CONFIG === 'object' ? window.VIEWER_CONFIG : null;
  const hasConfig = !!raw;
  const cfg = { ...(raw || {}), options: Array.isArray(raw?.options) ? raw.options : [], states: Array.isArray(raw?.states) ? raw.states : [] };
  const root = document.documentElement;
  const params = new URLSearchParams(location.search);
  const handlers = {};
  const values = {};
  const listeners = [];
  const mock = root.dataset.mock || null;
  const nav = params.get('reviewNav');
  const page = root.dataset.page || null; // Lavish serves an opened page as index.html: declare it
  const dock = params.get('dock');
  let ready = false;
  let documentStarted = false;
  let homeInitialized = false;
  let homeAnnounced = false;
  let startupFailed = false;
  const framed = dock === '0' && window.parent !== window;
  const startup = framed && nav ? new AbortController() : null;
  const failStartup = () => { startupFailed = true; };
  if (startup) {
    addEventListener('error', failStartup, { signal: startup.signal });
    addEventListener('unhandledrejection', failStartup, { signal: startup.signal });
  }

  function announceHome() {
    if (!startup || homeAnnounced || !documentStarted || !homeInitialized || !ready || !hasConfig || startupFailed) return;
    // Every configured value the URL names has applied (other parameters, such as a host's own, do not count).
    const keys = new Set([...cfg.options.filter(applicable).map((o) => o.key), ...cfg.states.map((s) => s.key)]);
    for (const [key, value] of params) {
      if (keys.has(key) && values[key] !== value) return;
    }
    homeAnnounced = true;
    startup.abort();
    window.parent.postMessage({ type: 'mock-ready', mock, page, nav }, '*');
  }

  const applicable = (o) => !o.only || !mock || o.only.includes(mock);
  const startValue = (o) => o.start || (o.choices.find((c) => c.rec) || o.choices[0]).value;

  function applyHandler(key) {
    if (!handlers[key]) return;
    try { handlers[key](values[key]); } catch (e) {
      failStartup();
      console.error('MockLive handler', key, e);
    }
  }
  function applyOne(key, value) {
    values[key] = String(value);
    root.dataset[key] = values[key];
    applyHandler(key);
  }

  function relink() {
    for (const a of document.querySelectorAll('a[href]')) {
      if (a.closest('[data-review-dock]')) continue;
      const raw = a.dataset.liveHref || a.getAttribute('href');
      if (!raw || raw.startsWith('#') || /^(mailto|tel|javascript):/i.test(raw)) continue;
      let u;
      try { u = new URL(raw, location.href); } catch { continue; }
      if (u.origin === location.origin && /\.html$/i.test(u.pathname)) {
        // Keep the link's own relative path; only the query carries the state.
        a.dataset.liveHref = raw;
        const q = new URLSearchParams(u.search);
        for (const [k, v] of Object.entries(values)) q.set(k, v);
        if (dock !== null) q.set('dock', dock);
        a.setAttribute('href', raw.split(/[?#]/)[0] + '?' + q + u.hash);
      } else if (/^https?:$/.test(u.protocol)) {
        a.target = '_blank';
        // Keep the link's own rel tokens; never send the review page's address as the referrer.
        a.rel = [...new Set([...a.rel.split(/\s+/).filter(Boolean), 'noopener', 'noreferrer'])].join(' ');
      }
    }
  }

  function notify() { for (const fn of listeners) { try { fn({ ...values }); } catch {} } }

  function init(opts = {}) {
    if (ready) {
      // Already started (on its own at DOMContentLoaded): take the late handlers and give each
      // the value already applied, so a deferred script's init still takes effect.
      for (const [key, fn] of Object.entries(opts.apply || {})) {
        handlers[key] = fn;
        if (key in values) applyHandler(key);
      }
      return MockLive;
    }
    Object.assign(handlers, opts.apply || {});
    if (dock === '0') {
      root.dataset.dock = '0';
      const st = document.createElement('style');
      st.textContent = 'html[data-dock="0"] [data-review-dock]{display:none!important}';
      document.head.append(st);
    }
    // Starting values: the option's start (or recommended) value, then a preset named by
    // ?preset=<id> (or the older ?bg=<id> / ?bg=key:value,key:value), then explicit key params.
    const preset = {};
    const named = params.get('preset') || params.get('bg');
    if (named && /:/.test(named)) for (const kv of named.split(',')) { const [k, v] = kv.split(':'); if (k && v !== undefined) preset[k.trim()] = v.trim(); }
    else if (named) {
      const p = (cfg.presets || []).find((x) => x.id === named);
      for (const o of cfg.options || []) {
        if (!p) break;
        const v = p.values === 'rec' ? (o.choices.find((c) => c.rec) || o.choices[0]).value : p.values === 'start' ? startValue(o) : p.values?.[o.key];
        if (v !== undefined) preset[o.key] = v;
      }
    }
    for (const o of cfg.options || []) {
      if (!applicable(o)) continue;
      applyOne(o.key, params.has(o.key) ? params.get(o.key) : o.key in preset ? preset[o.key] : startValue(o));
    }
    for (const s of cfg.states || []) applyOne(s.key, params.has(s.key) ? params.get(s.key) : s.off);
    relink();
    ready = true;
    return MockLive;
  }

  // '*' was used by the sender on purpose (opaque origin), so the origin is not checked here:
  // only the frame's own parent, sending a mock-set message, may drive the mock.
  // Newest pick wins: a framing page's mock-set may carry the time of each pick (at). A timed pick
  // applies only when it is newer than both the last timed pick applied here and the page's own
  // pick (MockLive.set); a tie keeps the page's pick. An untimed pick (the template viewer) applies.
  const localAt = {}, seenAt = {};   // per key: the page's own latest pick, the latest timed parent pick applied
  addEventListener('message', (e) => {
    if (e.source !== window.parent || e.data?.type !== 'mock-set' || (nav && e.data.nav !== nav)) return;
    const at = e.data.at || {};
    for (const [k, v] of Object.entries(e.data.values || {})) {
      const t = at[k];
      if (t !== undefined && (localAt[k] >= t || seenAt[k] >= t)) continue;
      if (t !== undefined) seenAt[k] = t; // before the handler runs: a pick it makes itself is newer
      applyOne(k, v);
    }
    relink();
    notify();
  });

  const MockLive = {
    mock,
    page,
    values,
    init,
    homeReady() {
      homeInitialized = true;
      announceHome();
    },
    set(key, value) {
      applyOne(key, value); relink(); notify();
      localAt[key] = Math.max(Date.now(), (seenAt[key] || 0) + 1, (localAt[key] || 0) + 1);   // always later than any pick seen here, so it never ties a known one
      // Framed: report a choice made inside the page (a mock's own control) so the framing page
      // can keep the same value; the time lets it keep whichever pick is newer.
      if (framed) window.parent.postMessage({ type: 'mock-changed', mock, page, nav, values: { [key]: value }, at: { [key]: localAt[key] } }, '*');
    },
    onChange(fn) { listeners.push(fn); },
    // Read-only status of the ready handshake, for tests: called = homeReady() ran.
    handshake() { return { called: homeInitialized, announced: homeAnnounced, failed: startupFailed }; },
  };
  window.MockLive = MockLive;
  function startDocument() {
    // Keep the default setup for mocks without their own init call.
    init();
    if (!framed) return;
    // The Home and the configuration both have to finish, in either order.
    setTimeout(() => {
      documentStarted = true;
      if (startup) announceHome();
      else window.parent.postMessage({ type: 'mock-nav', mock, page, nav }, '*');
    }, 0);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startDocument, { once: true });
  else setTimeout(startDocument, 0);
})();
