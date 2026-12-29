'use client'

import { useRef } from 'react'

/* ───────────── Bottom sheet com arrastar para fechar ───────────── */
export function Sheet({ open, onClose, children }: { open: boolean; onClose: () => void; children: React.ReactNode }) {
  const sheetRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const startY = useRef(0)

  const fecharAnimado = () => {
    const sheet = sheetRef.current
    const overlay = overlayRef.current
    if (!sheet || !overlay) return onClose()
    sheet.style.transition = 'transform .28s cubic-bezier(.4,0,1,1)'
    sheet.style.transform = 'translateY(100%)'
    overlay.style.transition = 'background .28s'
    overlay.style.background = 'rgba(0,0,0,0)'
    setTimeout(() => {
      sheet.style.transform = ''
      sheet.style.transition = ''
      overlay.style.background = ''
      overlay.style.transition = ''
      onClose()
    }, 280)
  }

  return (
    <div ref={overlayRef} className={'overlay' + (open ? ' open' : '')} onClick={(e) => { if (e.target === overlayRef.current) fecharAnimado() }}>
      <div
        ref={sheetRef}
        className="sheet"
        onTouchStart={(e) => { startY.current = e.touches[0].clientY; if (sheetRef.current) sheetRef.current.style.transition = 'none' }}
        onTouchMove={(e) => {
          const dy = e.touches[0].clientY - startY.current
          const sheet = sheetRef.current
          if (sheet && dy > 0 && sheet.scrollTop <= 0) {
            sheet.style.transform = `translateY(${dy}px)`
            if (overlayRef.current) overlayRef.current.style.background = `rgba(0,0,0,${Math.max(0, 0.45 - dy / 400)})`
          }
        }}
        onTouchEnd={(e) => {
          const dy = e.changedTouches[0].clientY - startY.current
          const sheet = sheetRef.current
          if (!sheet) return
          sheet.style.transition = ''
          if (dy > 100 && sheet.scrollTop <= 0) fecharAnimado()
          else { sheet.style.transform = ''; if (overlayRef.current) overlayRef.current.style.background = '' }
        }}
      >
        <div className="sheet-handle" />
        {children}
      </div>
    </div>
  )
}

