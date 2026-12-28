import { useEffect, useId, useRef } from 'react'
import type { KeyboardEvent } from 'react'
import { X } from 'lucide-react'

export function Tabs({ items, active, onChange, label, panelId }: {
  items: { id: string; label: string }[]
  active: string
  onChange: (id: string) => void
  label: string
  panelId: string
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let next = index
    if (event.key === 'ArrowRight') next = (index + 1) % items.length
    else if (event.key === 'ArrowLeft') next = (index - 1 + items.length) % items.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = items.length - 1
    else return
    event.preventDefault()
    onChange(items[next].id)
    document.getElementById(`tab-${panelId}-${items[next].id}`)?.focus()
  }
  return (
    <div className="tabs" role="tablist" aria-label={label}>
      {items.map((item, index) => (
        <button key={item.id} type="button" role="tab" id={`tab-${panelId}-${item.id}`} aria-controls={panelId} aria-selected={active === item.id} tabIndex={active === item.id ? 0 : -1} onClick={() => onChange(item.id)} onKeyDown={(event) => onKeyDown(event, index)}>{item.label}</button>
      ))}
    </div>
  )
}

export function ConfirmDialog({ title, description, confirmLabel, onConfirm, onClose, destructive = true }: {
  title: string; description: string; confirmLabel: string; onConfirm: () => void; onClose: () => void; destructive?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const cancelRef = useRef<HTMLButtonElement>(null)
  const openerRef = useRef<HTMLElement | null>(null)
  const id = useId()
  const descriptionId = `${id}-description`
  useEffect(() => {
    const dialog = ref.current
    openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    dialog?.showModal()
    cancelRef.current?.focus()
    return () => {
      if (dialog?.open) dialog.close()
      requestAnimationFrame(() => {
        const opener = openerRef.current
        if (opener?.isConnected) opener.focus({ preventScroll: true })
        else {
          const fallback = document.getElementById('history-title') || document.getElementById('main-content')
          fallback?.focus({ preventScroll: true })
        }
      })
    }
  }, [])
  return (
    <dialog ref={ref} className="confirm-dialog" aria-labelledby={id} aria-describedby={descriptionId} onKeyDown={(event) => {
        if (event.key !== 'Tab') return
        const controls = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not([disabled])'))
        const first = controls[0]
        const last = controls[controls.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }} onCancel={(event) => { event.preventDefault(); onClose() }} onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="dialog-content">
        <button className="icon-button dialog-close" type="button" onClick={onClose} aria-label="关闭确认窗口"><X size={20} /></button>
        <h2 id={id}>{title}</h2>
        <p id={descriptionId}>{description}</p>
        <div className="dialog-actions">
          <button ref={cancelRef} type="button" className="button button-secondary" onClick={onClose} autoFocus>取消</button>
          <button type="button" className={`button ${destructive ? 'button-danger' : 'button-primary'}`} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </dialog>
  )
}

export function Toast({ message, tone = 'success', onClose, action }: {
  message: string; tone?: 'success' | 'error'; onClose: () => void; action?: { label: string; onClick: () => void }
}) {
  return (
    <div className={`toast toast-${tone}`} role={tone === 'error' ? 'alert' : 'status'}>
      <span>{message}</span>
      {action && <button className="toast-action" onClick={action.onClick}>{action.label}</button>}
      <button className="icon-button" onClick={onClose} aria-label="关闭提示"><X size={17} /></button>
    </div>
  )
}
