"use client"

import { cn } from "@/lib/utils"

// 둘~넷 중 하나 고르기(UI_GUIDE.md). 붙어 있는 2px 테두리 버튼, 고른 쪽은 검정 채움.
// 화면 내용을 통째로 바꾸면 Tabs, 값 하나를 고르면 Segmented, 다섯 개 이상이면 Select.
function Segmented<T extends string>({
  value,
  onChange,
  options,
  label,
  disabled = false,
  fill = false,
  className,
}: {
  value: T
  onChange: (value: T) => void
  options: readonly (readonly [T, string])[]
  /** 스크린리더용 묶음 이름 */
  label: string
  /** 아직 고를 수 없을 때(앞 칸을 먼저 골라야 할 때) 자리는 그대로 두고 흐리게 */
  disabled?: boolean
  /** 칸 너비를 꽉 채우고 버튼끼리 같은 너비로(폼 안에서 다른 칸과 줄 맞출 때) */
  fill?: boolean
  className?: string
}) {
  return (
    <div data-slot="segmented" role="group" aria-label={label} aria-disabled={disabled || undefined} className={cn("flex", fill && "w-full", className)}>
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          disabled={disabled}
          onClick={() => onChange(v)}
          className={cn(
            "min-h-11 cursor-pointer border-2 border-line px-3.5 text-sm font-bold not-first:-ml-0.5 focus-visible:relative focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:border-grey disabled:text-mut disabled:hover:bg-background",
            fill && "min-w-0 flex-1 basis-0 px-1",
            value === v ? "bg-ink text-background" : "bg-background text-ink hover:bg-soft",
            disabled && value === v && "border-grey bg-grey text-ink",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  )
}

export { Segmented }
