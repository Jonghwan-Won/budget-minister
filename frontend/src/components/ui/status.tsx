import * as React from "react"
import { cn } from "@/lib/utils"

// 화면 상태 표시(UI_GUIDE.md). 문구는 04_화면설계서.md 8절 표를 그대로 쓴다.
// EmptyState   — 보여 줄 내역이 없을 때. 다음 행동이 있으면 action에 버튼을 넣는다.
// LoadingState — 불러오는 중. 모션 없음 원칙에 따라 돌아가는 아이콘 없이 글자만.
// Notice       — 화면 위 안내 띠. tone="signal"은 주의가 필요한 안내(미분류 등).

function EmptyState({ children, action, className }: { children: React.ReactNode; action?: React.ReactNode; className?: string }) {
  return (
    <div data-slot="empty-state" className={cn("grid justify-items-start gap-3 py-9 text-mut", className)}>
      <p className="m-0">{children}</p>
      {action}
    </div>
  )
}

function LoadingState({ children = "불러오는 중이에요.", className }: { children?: React.ReactNode; className?: string }) {
  return (
    <p data-slot="loading-state" role="status" aria-live="polite" className={cn("py-9 text-mut", className)}>
      {children}
    </p>
  )
}

function Notice({
  tone = "default",
  className,
  ...props
}: React.ComponentProps<"div"> & { tone?: "default" | "signal" }) {
  return (
    <div
      data-slot="notice"
      role={tone === "signal" ? "alert" : "status"}
      className={cn(
        "flex flex-wrap items-center gap-x-3 gap-y-1 border-l-[6px] bg-soft px-3.5 py-2.5 text-sm",
        tone === "signal" ? "border-signal" : "border-line",
        className
      )}
      {...props}
    />
  )
}

export { EmptyState, LoadingState, Notice }
