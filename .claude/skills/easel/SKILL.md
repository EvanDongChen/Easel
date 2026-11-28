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
  runs in-browser; first run downloads the model and the browser caches it.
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
- [ ] Home: create-design presets + custom size, recent designs grid (rename, delete)
- [ ] Top bar: home, File (rename, new, download), Resize, undo/redo, saved indicator, Download
- [ ] Left rail: Templates, Elements, Text, Uploads, Draw/Tools, Layers; collapsible panel
- [ ] Bottom bar: zoom slider + %, fit, page count, pages grid view
- [ ] Multiple pages: add, duplicate, delete, reorder, "Add page" button under page
- [ ] Autosave to IndexedDB

**Canvas interaction**
- [ ] White corner handles, pill side handles, rotate handle *below* the element
- [ ] Floating mini toolbar above selection (lock, duplicate, delete, more)
- [ ] Snapping/alignment guides to page edges/centre and other elements
- [ ] Ctrl+wheel zoom, wheel/space-drag pan, fit to screen
- [ ] Right-click menu: copy, paste, duplicate, delete, align to page, lock, layer order, group
- [ ] Shortcuts: Del, Ctrl+C/V/X/D/Z/Y/A/G, arrows (+Shift), Esc, T/R/C/L quick add
- [ ] Drag from side panel onto canvas; drop/paste image files from OS
- [ ] Content outside the page is hidden

**Text**
- [ ] Heading / subheading / body presets; new text selected & ready to type
- [ ] Toolbar: font (searchable), size −/+, colour, bold, italic, underline, strike, align,
      list, letter spacing + line height, uppercase, transparency, Effects, Position
- [ ] Effects: shadow, lift, hollow, splice, outline, neon, background (curve: later)

**Elements**
- [ ] Shapes: square, rounded, circle, triangle(s), diamond, polygons, star, arrow, heart
- [ ] Lines: solid, dashed, dotted, arrow
- [ ] Shape toolbar: fill, border (colour/width/style), corner rounding, transparency
- [ ] Freehand draw: pen, marker, highlighter, colour, size

**Images**
- [ ] Uploads panel (IndexedDB), drag-drop, paste
- [ ] Toolbar: Edit, **BG Remover (free, local)**, crop, flip, corner rounding, border,
      transparency
- [ ] Edit panel: adjust (brightness, contrast, saturation, hue, vibrance, blur…),
      filters (mono, sepia, vintage…), restore original after BG removal

**Position panel**
- [ ] Arrange: forward, backward, to front, to back; align to page (6)
- [ ] Advanced: width, height, ratio lock, X, Y, rotate
- [ ] Layers tab: list, select, drag reorder, lock, hide

**Export**
- [ ] PNG / JPG / PDF / SVG, size multiplier, transparent background, page selection

**Not planned (needs Canva's servers or licensed content):** AI generators, stock
photo/graphic libraries, real-time collaboration, comments, brand kit, animation.

## Gotchas

- Fabric 7 defaults `originX/originY` to `'center'`; `left/top` are the object centre.
- Custom props are serialized via `FabricObject.customProperties`.
- `before:render` fires after `clearContext`, so draw the workspace and page there;
  draw the outside-page mask and snap guides in `after:render`.
