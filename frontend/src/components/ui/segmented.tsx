"use client"

import { cn } from "@/lib/utils"

// 둘~넷 중 하나 고르기(UI_GUIDE.md). 붙어 있는 2px 테두리 버튼, 고른 쪽은 검정 채움.
// 화면 내용을 통째로 바꾸면 Tabs, 값 하나를 고르면 Segmented, 다섯 개 이상이면 Select.
function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  className,
}: {
  value: T
  onChange: (value: T) => void
  options: readonly (readonly [T, string])[]
  /** 스크린리더용 묶음 이름 */
  label: string
  className?: string
}) {
  return (
    <div data-slot="segmented" role="group" aria-label={label} className={cn("flex", className)}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "min-h-11 cursor-pointer border-2 border-line px-3.5 text-sm font-bold not-first:-ml-0.5 focus-visible:relative focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring",
            value === v ? "bg-ink text-background" : "bg-background text-ink hover:bg-soft",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export { Segmented }
