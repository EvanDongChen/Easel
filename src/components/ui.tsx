import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Editor } from '../editor/Editor'

/** Re-renders the component whenever the editor reports a change. */
export function useEditor(editor: Editor | null) {
  useSyncExternalStore(
    editor ? editor.subscribe : noopSubscribe,
    editor ? editor.getVersion : zero,
  )
  return editor
}
const noopSubscribe = () => () => {}
const zero = () => 0

export function useOutside(ref: React.RefObject<HTMLElement | null>, onOutside: () => void, active = true) {
  useEffect(() => {
    if (!active) return
    const h = (ev: PointerEvent) => {
      if (ref.current && !ref.current.contains(ev.target as Node)) onOutside()
    }
    const k = (ev: KeyboardEvent) => ev.key === 'Escape' && onOutside()
    window.addEventListener('pointerdown', h, true)
    window.addEventListener('keydown', k)
    return () => {
      window.removeEventListener('pointerdown', h, true)
      window.removeEventListener('keydown', k)
    }
  }, [ref, onOutside, active])
}

// ---------- buttons ----------

export function IconBtn(props: {
  title: string
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => void
  active?: boolean
  disabled?: boolean
  children: ReactNode
  className?: string
  shortcut?: string
}) {
  return (
    <button
      type="button"
      className={`icon-btn ${props.active ? 'is-active' : ''} ${props.className ?? ''}`}
      onClick={props.onClick}
      disabled={props.disabled}
      aria-label={props.title}
      data-tip={props.shortcut ? `${props.title}  ${props.shortcut}` : props.title}
    >
      {props.children}
    </button>
  )
}

// ---------- popover ----------

/** A dropdown anchored under a trigger button. */
export function Popover(props: {
  trigger: (open: boolean, toggle: () => void) => ReactNode
  children: (close: () => void) => ReactNode
  align?: 'left' | 'right' | 'center'
  width?: number
  className?: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  const close = () => setOpen(false)
  useOutside(ref, close, open)
  return (
    <div className={`popover-wrap ${props.className ?? ''}`} ref={ref}>
      {props.trigger(open, () => setOpen((o) => !o))}
      {open && (
        <div className={`popover popover-${props.align ?? 'left'}`} style={{ width: props.width }}>
          {props.children(close)}
        </div>
      )}
    </div>
  )
}

// ---------- modal ----------

export function Modal(props: { onClose: () => void; children: ReactNode; width?: number; className?: string }) {
  useEffect(() => {
    const k = (ev: KeyboardEvent) => ev.key === 'Escape' && props.onClose()
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [props])
  return createPortal(
    <div className="modal-backdrop" onPointerDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div className={`modal ${props.className ?? ''}`} style={{ width: props.width }} role="dialog">
        {props.children}
      </div>
    </div>,
    document.body,
  )
}

export function ConfirmModal(props: {
  title: string
  body: ReactNode
  confirm: string
  danger?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal onClose={props.onClose} width={400}>
      <h3 className="modal-title">{props.title}</h3>
      <div className="modal-body">{props.body}</div>
      <div className="modal-actions">
        <button className="btn" onClick={props.onClose}>
          Cancel
        </button>
        <button
          className={`btn ${props.danger ? 'btn-danger' : 'btn-primary'}`}
          onClick={() => {
            props.onConfirm()
            props.onClose()
          }}
          autoFocus
        >
          {props.confirm}
        </button>
      </div>
    </Modal>
  )
}

// ---------- inputs ----------

export function Slider(props: {
  label?: string
  value: number
  min: number
  max: number
  step?: number
  onChange: (v: number) => void
  onCommit?: (v: number) => void
  suffix?: string
}) {
  const pct = ((props.value - props.min) / (props.max - props.min)) * 100
  return (
    <div className="slider-row">
      {props.label && <span className="slider-label">{props.label}</span>}
      <div className="slider-line">
        <input
          type="range"
          className="slider"
          min={props.min}
          max={props.max}
          step={props.step ?? 1}
          value={props.value}
          style={{ ['--pct' as string]: `${pct}%` }}
          onChange={(e) => props.onChange(Number(e.target.value))}
          onPointerUp={(e) => props.onCommit?.(Number((e.target as HTMLInputElement).value))}
        />
        <NumberField
          value={props.value}
          min={props.min}
          max={props.max}
          onCommit={(v) => {
            props.onChange(v)
            props.onCommit?.(v)
          }}
          className="slider-num"
          suffix={props.suffix}
        />
      </div>
    </div>
  )
}

/** A number input that only commits on Enter / blur, and supports arrow-key stepping. */
export function NumberField(props: {
  value: number
  onCommit: (v: number) => void
  min?: number
  max?: number
  step?: number
  decimals?: number
  className?: string
  suffix?: string
  label?: string
}) {
  const fmt = (v: number) => {
    const d = props.decimals ?? 0
    return String(Math.round(v * 10 ** d) / 10 ** d)
  }
  const [text, setText] = useState(fmt(props.value))
  const [focused, setFocused] = useState(false)
  useLayoutEffect(() => {
    if (!focused) setText(fmt(props.value))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.value, focused])
  const commit = (raw: string) => {
    let v = Number(raw)
    if (!Number.isFinite(v)) {
      setText(fmt(props.value))
      return
    }
    if (props.min !== undefined) v = Math.max(props.min, v)
    if (props.max !== undefined) v = Math.min(props.max, v)
    props.onCommit(v)
    setText(fmt(v))
  }
  return (
    <label className={`num-field ${props.className ?? ''}`}>
      {props.label && <span className="num-label">{props.label}</span>}
      <input
        value={text}
        inputMode="decimal"
        onFocus={(e) => {
          setFocused(true)
          e.target.select()
        }}
        onBlur={(e) => {
          setFocused(false)
          commit(e.target.value)
        }}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur()
          if (e.key === 'Escape') {
            setText(fmt(props.value))
            ;(e.target as HTMLInputElement).blur()
          }
          if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
            e.preventDefault()
            const step = (props.step ?? 1) * (e.shiftKey ? 10 : 1)
            const v = Number(text) + (e.key === 'ArrowUp' ? step : -step)
            commit(String(v))
          }
        }}
      />
      {props.suffix && <span className="num-suffix">{props.suffix}</span>}
    </label>
  )
}

export function Swatch(props: { color: string; size?: number; onClick?: () => void; title?: string; active?: boolean }) {
  const transparent = !props.color || props.color === 'transparent'
  return (
    <button
      type="button"
      className={`swatch ${transparent ? 'is-transparent' : ''} ${props.active ? 'is-active' : ''}`}
      style={{ background: transparent ? undefined : props.color, width: props.size, height: props.size }}
      onClick={props.onClick}
      title={props.title ?? props.color}
      aria-label={props.title ?? props.color}
    />
  )
}

export function Toggle(props: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <label className="toggle-row">
      <span>{props.label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={props.checked}
        className={`toggle ${props.checked ? 'is-on' : ''}`}
        onClick={() => props.onChange(!props.checked)}
      >
        <span />
      </button>
    </label>
  )
}

export function Spinner({ size = 16 }: { size?: number }) {
  return <span className="spinner" style={{ width: size, height: size }} />
}

// ---------- toasts ----------

type Toast = { id: number; text: string; kind?: 'error' | 'info' }
let toasts: Toast[] = []
const toastListeners = new Set<() => void>()
export function toast(text: string, kind: Toast['kind'] = 'info') {
  const id = Date.now() + Math.random()
  toasts = [...toasts, { id, text, kind }]
  toastListeners.forEach((f) => f())
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id)
    toastListeners.forEach((f) => f())
  }, 3800)
}
export function Toasts() {
  const list = useSyncExternalStore(
    (f) => {
      toastListeners.add(f)
      return () => toastListeners.delete(f)
    },
    () => toasts,
  )
  return createPortal(
    <div className="toasts">
      {list.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          {t.text}
        </div>
      ))}
    </div>,
    document.body,
  )
}
