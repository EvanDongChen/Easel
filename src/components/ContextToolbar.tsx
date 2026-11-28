import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  ChevronDown,
  Crop,
  FlipHorizontal2,
  FlipVertical2,
  Group as GroupIcon,
  Italic,
  LayoutGrid,
  Minus,
  MoveHorizontal,
  Plus,
  SlidersHorizontal,
  Spline,
  Strikethrough,
  Underline,
  Ungroup,
  Wand2,
  Square,
  Image as ImageIcon,
} from 'lucide-react'
import { FabricImage, Rect, Textbox } from 'fabric'
import type { EObj, Editor } from '../editor/Editor'
import { isBold } from '../editor/Editor'
import type { LineStyle } from '../editor/shapes'
import { IconBtn, Popover, Slider } from './ui'
import type { PanelState } from './SidePanel'
import { BgRemoveButton } from '../panels/EditImagePanel'

interface Props {
  editor: Editor
  panel: PanelState
  openPanel: (p: PanelState) => void
  onCrop: (img: FabricImage) => void
}

const Sep = () => <span className="tb-sep" />

function Transparency({ editor }: { editor: Editor }) {
  const sel = editor.selected()
  const value = Math.round((sel[0]?.opacity ?? 1) * 100)
  return (
    <Popover
      align="right"
      width={280}
      trigger={(open, toggle) => (
        <IconBtn title="Transparency" active={open} onClick={toggle}>
          <svg width="20" height="20" viewBox="0 0 20 20">
            <defs>
              <pattern id="ck" width="5" height="5" patternUnits="userSpaceOnUse">
                <rect width="2.5" height="2.5" fill="currentColor" />
                <rect x="2.5" y="2.5" width="2.5" height="2.5" fill="currentColor" />
              </pattern>
            </defs>
            <rect x="2" y="2" width="16" height="16" rx="2" fill="url(#ck)" opacity="0.8" />
          </svg>
        </IconBtn>
      )}
    >
      {() => (
        <Slider
          label="Transparency"
          value={value}
          min={0}
          max={100}
          onChange={(v) => editor.update({ opacity: v / 100 })}
        />
      )}
    </Popover>
  )
}

function PositionBtn({ panel, openPanel }: Pick<Props, 'panel' | 'openPanel'>) {
  return (
    <button className={`tb-text ${panel.type === 'position' ? 'is-active' : ''}`} onClick={() => openPanel({ type: 'position' })}>
      Position
    </button>
  )
}

function ColorButton(props: { color: string; title: string; active: boolean; onClick: () => void; text?: boolean }) {
  if (props.text) {
    return (
      <IconBtn title={props.title} active={props.active} onClick={props.onClick}>
        <span className="text-color-btn">
          A<i style={{ background: props.color }} />
        </span>
      </IconBtn>
    )
  }
  return (
    <button className={`tb-swatch ${props.active ? 'is-active' : ''}`} onClick={props.onClick} aria-label={props.title} data-tip={props.title}>
      <span
        className={`swatch ${!props.color || props.color === 'transparent' ? 'is-transparent' : ''}`}
        style={{ display: 'block', width: 26, height: 26, background: props.color === 'transparent' ? undefined : props.color }}
      />
    </button>
  )
}

function TextTools({ editor, panel, openPanel }: Props) {
  const t = editor.active as Textbox & EObj
  const size = Math.round(t.fontSize * 10) / 10
  const setSize = (s: number) => editor.updateText({ fontSize: Math.max(1, Math.min(800, s)) })
  const alignNext: Record<string, string> = { left: 'center', center: 'right', right: 'justify', justify: 'left' }
  const ALIGN_ICONS: Record<string, typeof AlignLeft> = { left: AlignLeft, center: AlignCenter, right: AlignRight, justify: AlignJustify }
  const AlignIcon = ALIGN_ICONS[t.textAlign] ?? AlignCenter
  return (
    <>
      <button className={`tb-font ${panel.type === 'font' ? 'is-active' : ''}`} onClick={() => openPanel({ type: 'font' })}>
        <span style={{ fontFamily: `"${t.fontFamily}"` }}>{t.fontFamily}</span>
        <ChevronDown size={16} />
      </button>
      <div className="tb-size">
        <button onClick={() => setSize(size - 1)} aria-label="Decrease font size">
          <Minus size={16} />
        </button>
        <Popover
          width={90}
          align="center"
          trigger={(_open, toggle) => (
            <input
              value={size}
              onChange={(e) => {
                const v = Number(e.target.value)
                if (Number.isFinite(v) && v > 0) setSize(v)
              }}
              onFocus={(e) => {
                e.target.select()
                toggle()
              }}
              aria-label="Font size"
            />
          )}
        >
          {(close) => (
            <div className="size-list">
              {[12, 14, 16, 18, 21, 24, 28, 32, 36, 42, 48, 56, 64, 72, 80, 88, 96, 104, 120, 144].map((s) => (
                <button
                  key={s}
                  onClick={() => {
                    setSize(s)
                    close()
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          )}
        </Popover>
        <button onClick={() => setSize(size + 1)} aria-label="Increase font size">
          <Plus size={16} />
        </button>
      </div>
      <ColorButton
        text
        title="Text colour"
        color={editor.getTextColor(t)}
        active={panel.type === 'color' && panel.target === 'text'}
        onClick={() => openPanel({ type: 'color', target: 'text' })}
      />
      <IconBtn title="Bold" shortcut="Ctrl+B" active={isBold(t.fontWeight)} onClick={() => editor.updateText({ fontWeight: isBold(t.fontWeight) ? 'normal' : 'bold' })}>
        <Bold size={18} />
      </IconBtn>
      <IconBtn title="Italic" shortcut="Ctrl+I" active={t.fontStyle === 'italic'} onClick={() => editor.updateText({ fontStyle: t.fontStyle === 'italic' ? 'normal' : 'italic' })}>
        <Italic size={18} />
      </IconBtn>
      <IconBtn title="Underline" shortcut="Ctrl+U" active={!!t.underline} onClick={() => editor.updateText({ underline: !t.underline })}>
        <Underline size={18} />
      </IconBtn>
      <IconBtn title="Strikethrough" active={!!t.linethrough} onClick={() => editor.updateText({ linethrough: !t.linethrough })}>
        <Strikethrough size={18} />
      </IconBtn>
      <IconBtn title="Alignment" onClick={() => editor.updateText({ textAlign: alignNext[t.textAlign] ?? 'left' })}>
        <AlignIcon size={18} />
      </IconBtn>
      <Popover
        width={280}
        trigger={(open, toggle) => (
          <IconBtn title="Spacing" active={open} onClick={toggle}>
            <MoveHorizontal size={18} />
          </IconBtn>
        )}
      >
        {() => (
          <>
            <Slider label="Letter spacing" value={Math.round(t.charSpacing)} min={-200} max={800} onChange={(v) => editor.updateText({ charSpacing: v })} />
            <Slider
              label="Line spacing"
              value={Math.round(t.lineHeight * 100) / 100}
              min={0.5}
              max={2.5}
              step={0.01}
              onChange={(v) => editor.updateText({ lineHeight: v })}
            />
          </>
        )}
      </Popover>
      <Sep />
      <button className={`tb-text ${panel.type === 'effects' ? 'is-active' : ''}`} onClick={() => openPanel({ type: 'effects' })}>
        Effects
      </button>
    </>
  )
}

function ShapeTools({ editor, panel, openPanel }: Props) {
  const o = editor.active as EObj
  const isRect = o instanceof Rect
  const sw = o.strokeWidth ?? 0
  const dash = o.strokeDashArray
  const style: LineStyle = !dash ? 'solid' : dash[0] < 1 ? 'dotted' : 'dashed'
  const setBorder = (w: number, s: LineStyle = style) =>
    editor.update({
      strokeWidth: w,
      strokeDashArray: s === 'solid' || !w ? null : s === 'dashed' ? [w * 3, w * 2] : [0.01, w * 2],
      strokeLineCap: s === 'dotted' ? 'round' : 'butt',
    })
  return (
    <>
      <ColorButton
        title="Colour"
        color={(o.fill as string) || 'transparent'}
        active={panel.type === 'color' && panel.target === 'fill'}
        onClick={() => openPanel({ type: 'color', target: 'fill' })}
      />
      <Popover
        width={290}
        trigger={(open, toggle) => (
          <IconBtn title="Border style" active={open} onClick={toggle}>
            <Square size={18} strokeDasharray={style === 'solid' ? undefined : '3 3'} />
          </IconBtn>
        )}
      >
        {() => (
          <>
            <div className="seg">
              {(['solid', 'dashed', 'dotted'] as LineStyle[]).map((s) => (
                <button key={s} className={style === s && sw > 0 ? 'is-active' : ''} onClick={() => setBorder(sw || Math.max(2, Math.round(editor.doc.width / 200)), s)}>
                  {s}
                </button>
              ))}
              <button className={!sw ? 'is-active' : ''} onClick={() => setBorder(0)}>
                none
              </button>
            </div>
            <Slider label="Border weight" value={sw} min={0} max={100} onChange={(v) => setBorder(v)} />
          </>
        )}
      </Popover>
      {sw > 0 && (
        <ColorButton
          title="Border colour"
          color={(o.stroke as string) || '#000'}
          active={panel.type === 'color' && panel.target === 'stroke'}
          onClick={() => openPanel({ type: 'color', target: 'stroke' })}
        />
      )}
      {isRect && (
        <Popover
          width={280}
          trigger={(open, toggle) => (
            <IconBtn title="Corner rounding" active={open} onClick={toggle}>
              <Spline size={18} />
            </IconBtn>
          )}
        >
          {() => (
            <Slider
              label="Corner rounding"
              value={Math.round((o as Rect).rx)}
              min={0}
              max={Math.round(Math.min((o as Rect).width, (o as Rect).height) / 2)}
              onChange={(v) => editor.update({ rx: v, ry: v })}
            />
          )}
        </Popover>
      )}
    </>
  )
}

function LineTools({ editor, panel, openPanel }: Props) {
  const o = editor.active as EObj
  const s = o.eLine!
  return (
    <>
      <ColorButton
        title="Line colour"
        color={(o.stroke as string) || '#000'}
        active={panel.type === 'color' && panel.target === 'stroke'}
        onClick={() => openPanel({ type: 'color', target: 'stroke' })}
      />
      <Popover
        width={290}
        trigger={(open, toggle) => (
          <IconBtn title="Line style" active={open} onClick={toggle}>
            <SlidersHorizontal size={18} />
          </IconBtn>
        )}
      >
        {() => (
          <>
            <div className="seg">
              {(['solid', 'dashed', 'dotted'] as LineStyle[]).map((st) => (
                <button key={st} className={s.style === st ? 'is-active' : ''} onClick={() => editor.setLineProps({ style: st })}>
                  {st}
                </button>
              ))}
            </div>
            <Slider label="Line weight" value={o.strokeWidth} min={1} max={80} onChange={(v) => editor.setLineProps({}, { strokeWidth: v })} />
            <div className="seg">
              <button className={s.arrowStart ? 'is-active' : ''} onClick={() => editor.setLineProps({ arrowStart: !s.arrowStart })}>
                ← Start arrow
              </button>
              <button className={s.arrowEnd ? 'is-active' : ''} onClick={() => editor.setLineProps({ arrowEnd: !s.arrowEnd })}>
                End arrow →
              </button>
            </div>
          </>
        )}
      </Popover>
    </>
  )
}

function ImageTools({ editor, panel, openPanel, onCrop }: Props) {
  const img = editor.active as FabricImage & EObj
  return (
    <>
      <button className={`tb-text ${panel.type === 'image' ? 'is-active' : ''}`} onClick={() => openPanel({ type: 'image' })}>
        <Wand2 size={16} /> Edit
      </button>
      <BgRemoveButton editor={editor} img={img} />
      <Sep />
      <IconBtn title="Crop" onClick={() => onCrop(img)}>
        <Crop size={18} />
      </IconBtn>
      <Popover
        width={180}
        trigger={(open, toggle) => (
          <button className={`tb-text ${open ? 'is-active' : ''}`} onClick={toggle}>
            Flip
          </button>
        )}
      >
        {(close) => (
          <div className="menu-list">
            <button
              onClick={() => {
                editor.update({ flipX: !img.flipX })
                close()
              }}
            >
              <FlipHorizontal2 size={16} /> Flip horizontal
            </button>
            <button
              onClick={() => {
                editor.update({ flipY: !img.flipY })
                close()
              }}
            >
              <FlipVertical2 size={16} /> Flip vertical
            </button>
          </div>
        )}
      </Popover>
      <Popover
        width={280}
        trigger={(open, toggle) => (
          <IconBtn title="Corner rounding" active={open} onClick={toggle}>
            <Spline size={18} />
          </IconBtn>
        )}
      >
        {() => (
          <Slider
            label="Corner rounding"
            value={Math.round(img.eRadius ?? 0)}
            min={0}
            max={Math.round(Math.min(img.getScaledWidth(), img.getScaledHeight()) / 2)}
            onChange={(v) => editor.setImageRadius(v)}
          />
        )}
      </Popover>
      <IconBtn title="Set image as background" onClick={() => editor.setImageAsBackground(img)}>
        <ImageIcon size={18} />
      </IconBtn>
    </>
  )
}

function DrawingTools({ editor, panel, openPanel }: Props) {
  const o = editor.active as EObj
  return (
    <>
      <ColorButton
        title="Colour"
        color={(o.stroke as string) || '#000'}
        active={panel.type === 'color' && panel.target === 'stroke'}
        onClick={() => openPanel({ type: 'color', target: 'stroke' })}
      />
      <Popover
        width={280}
        trigger={(open, toggle) => (
          <IconBtn title="Thickness" active={open} onClick={toggle}>
            <SlidersHorizontal size={18} />
          </IconBtn>
        )}
      >
        {() => <Slider label="Thickness" value={o.strokeWidth} min={1} max={80} onChange={(v) => editor.update({ strokeWidth: v })} />}
      </Popover>
    </>
  )
}

function MultiTools({ editor }: Props) {
  return (
    <>
      <button className="tb-text" onClick={() => editor.group()}>
        <GroupIcon size={16} /> Group
      </button>
      <Popover
        width={210}
        trigger={(open, toggle) => (
          <button className={`tb-text ${open ? 'is-active' : ''}`} onClick={toggle}>
            <LayoutGrid size={16} /> Align
          </button>
        )}
      >
        {(close) => (
          <div className="menu-list">
            {(['left', 'center', 'right', 'top', 'middle', 'bottom'] as const).map((d) => (
              <button
                key={d}
                onClick={() => {
                  editor.align(d)
                  close()
                }}
              >
                Align {d}
              </button>
            ))}
            <button onClick={() => editor.distribute('h')}>Space evenly horizontally</button>
            <button onClick={() => editor.distribute('v')}>Space evenly vertically</button>
          </div>
        )}
      </Popover>
    </>
  )
}

export function ContextToolbar(props: Props) {
  const { editor, panel, openPanel } = props
  const kind = editor.kind
  if (kind === 'none') {
    return (
      <div className="ctx-toolbar">
        <ColorButton
          title="Background colour"
          color={editor.page.background}
          active={panel.type === 'color' && panel.target === 'background'}
          onClick={() => openPanel({ type: 'color', target: 'background' })}
        />
        <span className="tb-hint">Background colour</span>
      </div>
    )
  }
  return (
    <div className="ctx-toolbar">
      {kind === 'text' && <TextTools {...props} />}
      {kind === 'shape' && <ShapeTools {...props} />}
      {kind === 'line' && <LineTools {...props} />}
      {kind === 'image' && <ImageTools {...props} />}
      {kind === 'drawing' && <DrawingTools {...props} />}
      {kind === 'multi' && <MultiTools {...props} />}
      {kind === 'group' && (
        <button className="tb-text" onClick={() => editor.ungroup()}>
          <Ungroup size={16} /> Ungroup
        </button>
      )}
      <Sep />
      <PositionBtn panel={panel} openPanel={openPanel} />
      <Transparency editor={editor} />
    </div>
  )
}
