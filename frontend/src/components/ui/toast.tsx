"use client"

import * as React from "react"
import { CircleCheckIcon } from "lucide-react"

// 토스트 — 저장·수정·삭제처럼 끝난 동작의 짧은 결과 한 줄(UI_GUIDE.md 6절).
// 화면 아래 가운데에 잠깐 떴다가 사라진다(기본 3초, 누르면 바로 닫힘). 모션 없음 원칙에 따라 애니메이션은 없다.
// 오류·주의, 링크·버튼이 필요한 결과, 계속 보여야 하는 안내는 토스트 대신 화면 안 Notice로.

type ToastItem = { id: number; message: string }

const Ctx = React.createContext<(message: string) => void>(() => {})

const DURATION = 3000

function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toast, setToast] = React.useState<ToastItem | null>(null)
  const seq = React.useRef(0)

  const show = React.useCallback((message: string) => {
    seq.current += 1
    setToast({ id: seq.current, message })
  }, [])

  React.useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(null), DURATION)
    return () => clearTimeout(timer)
  }, [toast])

  return (
    <Ctx.Provider value={show}>
      {children}
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4"
      >
        {toast && (
          <button
            key={toast.id}
            type="button"
            data-slot="toast"
            onClick={() => setToast(null)}
            aria-label={`${toast.message} (알림 닫기)`}
            className="pointer-events-auto flex min-h-11 max-w-[min(100%,28rem)] cursor-pointer items-center gap-2.5 border-2 border-line bg-ink px-4 py-2.5 text-left text-sm font-bold text-background"
          >
            <CircleCheckIcon aria-hidden className="size-5 shrink-0 text-ok" />
            <span>{toast.message}</span>
          </button>
        )}
      </div>
    </Ctx.Provider>
  )
}

/** 토스트 띄우기: const toast = useToast(); toast("고쳤어요.") */
function useToast() {
  return React.useContext(Ctx)
}

export { ToastProvider, useToast }
