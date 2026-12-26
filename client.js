/*
 * Put pinned plugin entries into DSH's own "More" drawer.
 *
 * DSH already lists unpinned sidebar panels in its "More" menu, and those
 * panels can be opened from there without being pinned again. The native
 * unpin state lives only in memory, so this small client plugin replays the
 * same unpin action once per page load. After the sidebar has settled it
 * disconnects and stays out of the way, so entries the user pins later in
 * the session remain pinned until the next page load.
 */
window.__ModuleLoader__.load({
  id: 'dsh-sidebar-more-drawer',
  factory() {
    const UNPIN_CLASS_SUFFIX = '_panelUnpin';
    const ROW_CLASS_SUFFIX = '_panelRow';
    const GIVE_UP_MS = 10000;
    const QUIET_MS = 1500;

    function isUnpinButton(node) {
      if (!node || node.tagName !== 'BUTTON') return false;
      const cls = node.getAttribute('class') || '';
      return cls.split(/\s+/).some(token => token.endsWith(UNPIN_CLASS_SUFFIX));
    }

    function sidebarReady() {
      return !!document.querySelector('button[class*="' + ROW_CLASS_SUFFIX + '"]');
    }

    function installCollapse() {
      if (typeof window === 'undefined' || typeof document === 'undefined') {
        return () => {};
      }

      let stopped = false;
      let observer = null;
      let timer = null;
      let deadline = null;
      let quietTimer = null;

      function stop() {
        if (stopped) return;
        stopped = true;
        if (observer) observer.disconnect();
        if (timer !== null) window.clearInterval(timer);
        if (deadline !== null) window.clearTimeout(deadline);
        if (quietTimer !== null) window.clearTimeout(quietTimer);
      }

      function drain() {
        if (stopped) return;
        if (!sidebarReady()) return;

        const unpinButtons = Array.from(document.querySelectorAll('button')).filter(isUnpinButton);
        if (unpinButtons.length > 0) {
          // Panels can register in several waves while plugins finish loading.
          // Always cancel a pending quiet timer and click whatever is present;
          // unpinning is idempotent for entries that are already unpinned.
          if (quietTimer !== null) {
            window.clearTimeout(quietTimer);
            quietTimer = null;
          }
          for (const button of unpinButtons) button.click();
          return;
        }
        // Nothing left to unpin. Wait a moment for late-registering panels,
        // then stop watching so entries the user pins later stay pinned.
        if (quietTimer === null) quietTimer = window.setTimeout(stop, QUIET_MS);
      }

      const Observer = window.MutationObserver || window.WebKitMutationObserver;
      if (typeof Observer === 'function') {
        observer = new Observer(drain);
        observer.observe(document.documentElement, { childList: true, subtree: true });
      }
      timer = window.setInterval(drain, 200);
      deadline = window.setTimeout(stop, GIVE_UP_MS);
      drain();
      return stop;
    }

    return {
      inject: [],
      apply(ctx) {
        if (typeof ctx.effect === 'function') {
          ctx.effect(installCollapse, 'dsh-sidebar-more-drawer: collapse plugin entries');
        } else {
          const dispose = installCollapse();
          if (typeof ctx.on === 'function') ctx.on('dispose', dispose);
        }
      },
    };
  },
});
