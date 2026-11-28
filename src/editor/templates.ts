import { Ellipse, Rect, Textbox } from 'fabric'
import type { FabricObject } from 'fabric'
import { ensureFont } from '../lib/fonts'
import type { Editor } from './Editor'
import { createShape } from './shapes'

/** Easel's own starter layouts, built for any page size. */
export interface Template {
  id: string
  name: string
  bg: string
  fonts: string[]
  build: (W: number, H: number) => FabricObject[]
  /** Colours for the panel thumbnail. */
  swatch: [string, string, string]
}

const text = (s: string, o: Partial<Textbox> & { left: number; top: number; width: number }) =>
  new Textbox(s, { textAlign: 'center', lineHeight: 1.15, fill: '#111111', fontFamily: 'Inter', ...o })

export const TEMPLATES: Template[] = [
  {
    id: 'headline',
    name: 'Bold headline',
    bg: '#ffd60a',
    fonts: ['Anton', 'Poppins'],
    swatch: ['#ffd60a', '#111111', '#ffffff'],
    build: (W, H) => {
      const m = Math.min(W, H)
      return [
        text('MAKE IT\nHAPPEN', { left: W / 2, top: H * 0.42, width: W * 0.86, fontFamily: 'Anton', fontSize: m * 0.19, lineHeight: 0.95 }),
        new Rect({ left: W / 2, top: H * 0.68, width: W * 0.18, height: m * 0.014, fill: '#111111' }),
        text('A short line to say a little more', { left: W / 2, top: H * 0.76, width: W * 0.8, fontFamily: 'Poppins', fontSize: m * 0.035 }),
      ]
    },
  },
  {
    id: 'quote',
    name: 'Quote card',
    bg: '#1d1f2b',
    fonts: ['Playfair Display', 'Lato'],
    swatch: ['#1d1f2b', '#f4d35e', '#ffffff'],
    build: (W, H) => {
      const m = Math.min(W, H)
      return [
        text('“', { left: W / 2, top: H * 0.24, width: W * 0.3, fontFamily: 'Playfair Display', fontSize: m * 0.3, fill: '#f4d35e' }),
        text('Simplicity is the soul of every good design.', {
          left: W / 2,
          top: H * 0.5,
          width: W * 0.78,
          fontFamily: 'Playfair Display',
          fontStyle: 'italic',
          fontSize: m * 0.07,
          fill: '#ffffff',
        }),
        text('— YOUR NAME', { left: W / 2, top: H * 0.74, width: W * 0.6, fontFamily: 'Lato', fontSize: m * 0.03, fill: '#f4d35e', charSpacing: 300 }),
      ]
    },
  },
  {
    id: 'sale',
    name: 'Sale poster',
    bg: '#ff6b6b',
    fonts: ['Archivo Black', 'Inter'],
    swatch: ['#ff6b6b', '#ffffff', '#1d1f2b'],
    build: (W, H) => {
      const m = Math.min(W, H)
      const burst = createShape('burst', W / 2, H * 0.42, m * 0.62)
      burst.set({ fill: '#ffffff' })
      return [
        burst,
        text('50%\nOFF', { left: W / 2, top: H * 0.42, width: m * 0.6, fontFamily: 'Archivo Black', fontSize: m * 0.13, fill: '#ff6b6b', lineHeight: 0.95 }),
        text('SUMMER SALE', { left: W / 2, top: H * 0.78, width: W * 0.9, fontFamily: 'Archivo Black', fontSize: m * 0.08, fill: '#ffffff' }),
        text('This weekend only', { left: W / 2, top: H * 0.86, width: W * 0.8, fontSize: m * 0.032, fill: '#1d1f2b' }),
      ]
    },
  },
  {
    id: 'invite',
    name: 'Invitation',
    bg: '#fefae0',
    fonts: ['Great Vibes', 'Cormorant Garamond'],
    swatch: ['#fefae0', '#bc6c25', '#283618'],
    build: (W, H) => {
      const m = Math.min(W, H)
      return [
        new Rect({ left: W / 2, top: H / 2, width: W * 0.88, height: H * 0.88, fill: '', stroke: '#bc6c25', strokeWidth: m * 0.006, strokeUniform: true }),
        text('You are invited', { left: W / 2, top: H * 0.3, width: W * 0.8, fontFamily: 'Great Vibes', fontSize: m * 0.11, fill: '#bc6c25' }),
        text('TO OUR GARDEN PARTY', { left: W / 2, top: H * 0.45, width: W * 0.8, fontFamily: 'Cormorant Garamond', fontWeight: 'bold', fontSize: m * 0.045, fill: '#283618', charSpacing: 200 }),
        text('Saturday, 14 June · 4 pm\n12 Willow Lane', { left: W / 2, top: H * 0.62, width: W * 0.8, fontFamily: 'Cormorant Garamond', fontSize: m * 0.04, fill: '#283618', lineHeight: 1.4 }),
      ]
    },
  },
  {
    id: 'minimal',
    name: 'Minimal circle',
    bg: '#eef2ff',
    fonts: ['DM Serif Display', 'DM Sans'],
    swatch: ['#eef2ff', '#4361ee', '#111111'],
    build: (W, H) => {
      const m = Math.min(W, H)
      return [
        new Ellipse({ left: W / 2, top: H * 0.4, rx: m * 0.26, ry: m * 0.26, fill: '#4361ee' }),
        text('New\nchapter', { left: W / 2, top: H * 0.4, width: m * 0.5, fontFamily: 'DM Serif Display', fontSize: m * 0.09, fill: '#ffffff', lineHeight: 1 }),
        text('Notes on starting over', { left: W / 2, top: H * 0.78, width: W * 0.8, fontFamily: 'DM Sans', fontSize: m * 0.04 }),
      ]
    },
  },
  {
    id: 'announce',
    name: 'Announcement',
    bg: '#ffffff',
    fonts: ['Bebas Neue', 'Work Sans'],
    swatch: ['#ffffff', '#0f9d8a', '#111111'],
    build: (W, H) => {
      const m = Math.min(W, H)
      return [
        new Rect({ left: W / 2, top: H * 0.16, width: W, height: H * 0.32, fill: '#0f9d8a' }),
        text('WE’RE MOVING', { left: W / 2, top: H * 0.16, width: W * 0.9, fontFamily: 'Bebas Neue', fontSize: m * 0.13, fill: '#ffffff' }),
        text('Our new studio opens on the first of the month. Come and say hello.', {
          left: W / 2,
          top: H * 0.55,
          width: W * 0.74,
          fontFamily: 'Work Sans',
          fontSize: m * 0.045,
          lineHeight: 1.35,
        }),
        text('hello@yourstudio.com', { left: W / 2, top: H * 0.86, width: W * 0.8, fontFamily: 'Work Sans', fontWeight: 'bold', fontSize: m * 0.032, fill: '#0f9d8a' }),
      ]
    },
  },
]

export async function applyTemplate(editor: Editor, t: Template) {
  await Promise.all(t.fonts.flatMap((f) => [ensureFont(f, 400), ensureFont(f, 700), ensureFont(f, 400, true)]))
  if (editor.canvas.getObjects().length) await editor.addPage()
  const objs = t.build(editor.doc.width, editor.doc.height)
  editor.batch(() => {
    for (const o of objs) {
      if (o instanceof Textbox) o.initDimensions()
      editor.canvas.add(o)
    }
  })
  editor.setBackground(t.bg)
  editor.canvas.requestRenderAll()
}
