import * as React from "react"
import { cn } from "@/lib/utils"

// 입력 묶음(UI_GUIDE.md)
// Field      — 위에 이름, 아래에 입력 칸, 그 아래 도움말 또는 오류 문구. 오류가 있으면 도움말 대신 오류를 빨간 글자로.
//              required면 이름 옆에 빨간 * (필수 표시는 이것 하나로 통일 — "비워도 돼요" 같은 선택 안내는 쓰지 않는다).
//              입력 칸에도 aria-required를 붙이고, 저장할 때 빈 필수 칸은 error로 알린다.
//              이름(라벨)을 눌러도 칸이 열리거나 포커스되지 않는다(htmlFor는 스크린리더용).
// CheckField — 체크박스 + 글자를 한 줄로 묶는 라벨. 글자를 눌러도 체크되고(Field와 다름), 줄 높이 44px를 지킨다.

function Field({
  label,
  htmlFor,
  required = false,
  help,
  error,
  className,
  children,
}: {
  label: React.ReactNode
  htmlFor?: string
  required?: boolean
  help?: React.ReactNode
  error?: React.ReactNode
  className?: string
  children: React.ReactNode
}) {
  return (
    <div data-slot="field" className={cn("grid gap-1.5", className)}>
      {/* 이름을 눌러도 칸이 열리거나 포커스되지 않게(목록을 닫으려고 바깥을 누르다 이름이 눌리는 일이 잦다).
          htmlFor 연결은 그대로 둬서 스크린리더는 칸 이름으로 읽는다 */}
      <label htmlFor={htmlFor} className="text-sm font-bold" onClick={(e) => e.preventDefault()}>
        {label}
        {required && (
          <>
            <span aria-hidden className="ml-0.5 text-signal">*</span>
            <span className="sr-only"> (필수)</span>
          </>
        )}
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
