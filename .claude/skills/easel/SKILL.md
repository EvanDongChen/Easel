---
name: easel
description: Working on Easel, the personal Canva-style design editor in this repo (React + TypeScript + Vite + Fabric.js, local background removal). Use before adding or changing any editor feature, UI panel, toolbar, export, storage or background-removal code, and when checking which Canva features Easel still lacks. Keeps the architecture map and the Canva parity checklist; update this file whenever either changes.
---

# Easel

Easel is a personal, original design editor that works like Canva. It copies Canva's
*features and interaction feel*, never its name, logo, colours, templates, stock media
or other assets.

## Keep this skill current (self-updating rule)

This file is the source of truth for future sessions. **In the same change** that:
- adds, removes or renames a module, panel, toolbar or store → update **Architecture**;
- ships or drops a feature → tick or untick it in **Canva parity checklist**;
- discovers a gotcha (Fabric quirk, build issue, browser limit) → add it to **Gotchas**;
- changes how to run or verify the app → update **Run and verify**.
Commit the skill edit together with the code change. Keep entries terse.

## Run and verify

- `npm run dev` → http://localhost:5173 (hash routes: `#/` home, `#/d/<id>` editor)
- `npx tsc -b` for types, `npm run build` for a full build, `npm run lint` (oxlint)
- Delegate long build/type-check output to the `haiku-helper` subagent (see CLAUDE.md).
- To compare feel against Canva, use Claude in Chrome on canva.com; open a new
  blank design, never edit the user's existing designs, close tabs when done.

## Architecture

- `src/lib/types.ts` — `DesignDoc` (pages of serialized Fabric objects, page coords
  with origin 0,0), `DesignMeta`, `AssetMeta`, `uid()`.
- `src/lib/storage.ts` — IndexedDB via idb-keyval. Designs: `doc:<id>` + `index`.
  Images live as Blobs in the asset store; canvas objects keep `eAsset` (asset id)
  and a session blob URL as `src`. **On load, rewrite every image `src` from `eAsset`.**
- `src/lib/bgRemove.ts` — `@imgly/background-removal` (AGPL, fine for personal use),
  runs in-browser via the `src/lib/bgWorker.ts` Web Worker; first run downloads the
  model from IMG.LY's CDN and the browser caches it.
- `src/lib/fonts.ts` — Google Fonts list; `ensureFont()` before measuring text.
- `src/lib/presets.ts` — design size presets.
- `src/editor/Editor.ts` — the engine (no React). Owns the Fabric `Canvas`, current page,
  zoom/pan, per-page undo stacks (JSON snapshots, 250 ms debounce), clipboard, snapping,
  keyboard shortcuts, pages, images (crop, radius, BG removal), drawing. React re-renders
  via `editor.subscribe`/`version` (`useEditor` in `components/ui.tsx`). `onDirty` → autosave.
  Group several edits into one undo step with `editor.batch(fn)`.
- `src/editor/setup.ts` — global Fabric defaults, `CUSTOM_PROPS` (all `e*` props), handle styling.
- `src/editor/shapes.ts` — shape/line factories; lines are Paths rebuilt on resize.
- `src/editor/effects.ts` — text effects, image adjustments/filters.
- `src/editor/render.ts` — off-screen page render, thumbnails, PNG/JPG/PDF export.
- `src/editor/templates.ts` — Easel's own starter layouts (built per page size).
- `src/components/EditorPage.tsx` — editor layout, autosave, drop/paste, panel state.
  `TopBar`, `ContextToolbar` (per selection kind), `SidePanel` (rail + panel router,
  `PanelState`), `CanvasOverlays` (floating menu, context menu, page chrome),
  `BottomBar` (+ `PageStrip`), `CropDialog`, `Home`, `ui.tsx` (shared primitives, toasts).
- `src/panels/` — side-panel contents: Design (templates), Elements, Text/Font/Effects,
  Uploads, Draw, Color, Position (Arrange + Layers), EditImage (BG remover, filters, adjust).
- `src/panels/drag.ts` — side-panel → canvas drag-and-drop payloads.

## Canva parity checklist

Observed in Canva's editor on 2026-11-27. `[x]` = done in Easel.

**Shell**
- [x] Home: create-design presets + custom size, recent designs grid (rename, delete)
- [x] Top bar: home, File (rename, new, download), Resize, undo/redo, saved indicator, Download
- [x] Left rail: Templates, Elements, Text, Uploads, Draw/Tools, Layers; collapsible panel
- [x] Bottom bar: zoom slider + %, fit, page count, pages grid view
- [x] Multiple pages: add, duplicate, delete, reorder, "Add page" button under page
- [x] Autosave to IndexedDB

**Canvas interaction**
- [x] White corner handles, pill side handles, rotate handle *below* the element
- [x] Floating mini toolbar above selection (lock, duplicate, delete, more)
- [x] Snapping/alignment guides to page edges/centre and other elements
- [x] Ctrl+wheel zoom, wheel/space-drag pan, fit to screen
- [x] Right-click menu: copy, paste, duplicate, delete, align to page, lock, layer order, group
- [x] Shortcuts: Del, Ctrl+C/V/X/D/Z/Y/A/G, arrows (+Shift), Esc, T/R/C/L quick add
- [x] Drag from side panel onto canvas; drop/paste image files from OS
- [x] Content outside the page is hidden

**Text**
- [x] Heading / subheading / body presets; new text selected & ready to type
- [x] Toolbar: font (searchable), size −/+, colour, bold, italic, underline, strike, align,
      letter spacing + line height, transparency, Effects, Position
- [ ] Text: bullet lists, uppercase toggle, curved text
- [x] Effects: shadow, lift, hollow, splice, outline, echo, neon, background

**Elements**
- [x] Shapes: square, rounded, circle, triangle(s), diamond, polygons, star, arrow, heart
- [x] Lines: solid, dashed, dotted, arrow
- [x] Shape toolbar: fill, border (colour/width/style), corner rounding, transparency
- [x] Freehand draw: pen, marker, highlighter, colour, size

**Images**
- [x] Uploads panel (IndexedDB), drag-drop, paste
- [x] Toolbar: Edit, **BG Remover (free, local, Web Worker)**, crop, flip, corner rounding,
      set as background, transparency
- [ ] Image side handles crop (like Canva) — currently hidden; crop via dialog
- [ ] Frames (shapes that hold a photo)
- [x] Edit panel: adjust (brightness, contrast, saturation, hue, vibrance, blur…),
      filters (mono, sepia, vintage…), restore original after BG removal

**Position panel**
- [x] Arrange: forward, backward, to front, to back; align to page (6)
- [x] Advanced: width, height, ratio lock, X, Y, rotate
- [x] Layers tab: list, select, drag reorder, lock, hide

**Export**
- [x] PNG / JPG / PDF, size multiplier, JPG quality, transparent background, page selection
- [ ] SVG export

**Not planned (needs Canva's servers or licensed content):** AI generators, stock
photo/graphic libraries, real-time collaboration, comments, brand kit, animation.

## Gotchas

- Fabric 7 defaults `originX/originY` to `'center'`; `left/top` are the object centre.
- Custom props are serialized via `FabricObject.customProperties`.
- Keep `controlsAboveOverlay: false`: handles live on the top canvas, so the outside-page
  mask (drawn in `after:render`) never hides them.
- imgly `proxyToWorker` still froze the UI; Easel runs removal in its own worker
  (`src/lib/bgWorker.ts`) and falls back to the main thread if the worker fails.
- Images live in IndexedDB as Blobs; history snapshots hold only session blob URLs.
- `before:render` fires after `clearContext`, so draw the workspace and page there;
  draw the outside-page mask and snap guides in `after:render`.
