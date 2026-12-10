import * as React from "react"
import { cn } from "@/lib/utils"

// 입력 묶음(UI_GUIDE.md)
// Field      — 위에 이름, 아래에 입력 칸, 그 아래 도움말 또는 오류 문구. 오류가 있으면 도움말 대신 오류를 빨간 글자로.
// CheckField — 체크박스 + 글자를 한 줄로 묶는 라벨. 글자를 눌러도 체크되고, 줄 높이 44px를 지킨다.

function Field({
  label,
  htmlFor,
  help,
  error,
  className,
  children,
}: {
  label: React.ReactNode
  htmlFor?: string
  help?: React.ReactNode
  error?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <div data-slot="field" className={cn("grid gap-1.5", className)}>
      <label htmlFor={htmlFor} className="text-sm font-bold">
        {label}
      </label>
      {children}
      {error ? (
        <p role="alert" className="text-[13px] font-bold text-signal">
          {error}
        </p>
      ) : (
        help && <p className="text-[13px] text-mut">{help}</p>
      )}
    </div>
  )
}

function CheckField({ className, ...props }: React.ComponentProps<"label">) {
  return (
    <label
      data-slot="check-field"
      className={cn("flex min-h-11 cursor-pointer items-center gap-2 text-sm has-disabled:cursor-not-allowed has-disabled:opacity-60", className)}
      {...props}
    />
  )
}

export { Field, CheckField }
