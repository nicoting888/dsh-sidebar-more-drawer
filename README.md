<div align="center">
  <img src="./assets/icon-180.png" width="96" height="96" alt="dsh-sidebar-more-drawer icon">
  <h1>dsh-sidebar-more-drawer</h1>
  <p>Keep your DSH sidebar focused on workspaces and sessions.</p>
  <p><a href="./README.zh-CN.md">中文说明</a></p>
</div>

`dsh-sidebar-more-drawer` is a small DeepSeek Harness (DSH) client plugin. On each
page load it unpins the sidebar entries that offer DSH's native unpin control, so
they move into DSH's built-in **More** drawer instead of taking up workspace
rows. Open them from **More** exactly as you did before; nothing is hidden or
removed from DSH.

## What it does

- Works with DSH's real sidebar: it clicks the same **Unpin** control you would
  click from the sidebar.
- Uses the built-in **More** menu as the drawer. Entries stay reachable there and
  keep opening their normal pages without being pinned again.
- Watches startup long enough for plugins that register their sidebar entries in
  several waves, then disconnects. The watch ends after **1.5 s** with nothing
  left to unpin, or at most after **10 s**.
- If you pin an entry again during the same session, it stays pinned until the
  next page load. Reloading re-applies the compact layout.
- Has no runtime dependencies, makes no network requests, and stores no data.

## Install

Install `dsh-sidebar-more-drawer` from the DSH plugin manager, or from a terminal:

```sh
dsh plugin add dsh-sidebar-more-drawer@1.0.0
```

Refresh the DSH window afterwards (restart DSH if the plugin was just installed).
For a release published in the last 24 hours, naming the exact version avoids
package managers that skip brand-new releases.

To turn the behavior off, disable or remove **Sidebar More Drawer** in DSH's
plugin management and refresh. Native sidebar behavior returns immediately.

## Compatibility

- **Tested on:** DSH Desktop on Windows with
  `@deepseek-ai/dsh-client-ui-sidebar@0.3.0-rc.5` (2026-12-26), with nine pinned
  plugin entries. The native **Plugins** entry stayed available and all nine
  entries could still be opened from **More**.
- **Declared range:** `dsh >=0.3.0-rc.5 <0.5.0-0`.
- The client targets DSH's web sidebar and relies on the native sidebar's
  `_panelRow` / `_panelUnpin` class-name suffixes and its existing **More** menu.
  DSH does not currently expose a public API for unpinning panels, so a future
  DSH redesign could change these internals. If entries stop collapsing after an
  upgrade, disable the plugin until it is updated.

The plugin affects entries that have DSH's native unpin control. Core entries
that DSH itself keeps fixed, such as the plugin management entry, are not
changed.

## How it works

1. The host half is an empty `apply()` hook; all behavior is in the web client.
2. After the sidebar renders, the client looks for pinned panel buttons with the
   native unpin class suffix and clicks them.
3. DSH responds exactly as it does for a manual unpin: the entry leaves the
   pinned list and appears in **More**.
4. A `MutationObserver` plus a 200 ms safety interval catches panels that load
   late. Both are disconnected after the quiet period or the 10 s deadline.
5. The returned cleanup function clears every observer and timer when the plugin
   is disabled or reloaded.

No files are modified, no settings are written, and no data leaves the page.

## Development

Requirements: Node.js 18 or newer for the tests; no install step is needed.

```sh
npm test               # unit tests for the client behavior and package layout
npm pack --dry-run     # inspect the npm tarball; prepack validates the manifest
python scripts/build_icons.py   # rebuild PNG icons (requires Pillow)
```

Repository: <https://github.com/nicoting888/dsh-sidebar-more-drawer>

## License

[MIT](./LICENSE) © 2026 nicoting888
