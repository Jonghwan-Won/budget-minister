"use client"

import * as React from "react"
import { ChevronDownIcon } from "lucide-react"
import { Popover as PopoverPrimitive } from "radix-ui"
import { matches } from "@/lib/search"
import { cn } from "@/lib/utils"

// 검색되는 선택 칸(UI_GUIDE.md). 목록이 길 때(대략 20개 이상) Select 대신 쓴다.
// 칸을 누르거나 타이핑하면 목록이 열리고, 글자·초성("ㅅㅂ" → 식비)으로 걸러진다.
// 키보드: ↑↓ 이동 · Enter 선택 · Esc 닫기. 마우스로 고를 때도 입력 칸 포커스는 유지한다.
// allowCustom: 목록에 없는 값도 "“…” 새로 입력"으로 고를 수 있다(결제수단처럼 쓴 값이 곧 목록인 경우).

export interface ComboboxOption {
  value: string
  /** 목록·칸에 보이는 글자이자 검색 대상 */
  label: string
  /** 같은 group끼리 묶어 머리글을 붙인다 */
  group?: string
}

/** allowCustom일 때 목록 끝에 붙는 "새로 입력" 항목 표시 */
const CUSTOM_GROUP = "새로 입력"

function Combobox({
  options,
  value,
  onChange,
  placeholder = "골라 주세요",
  emptyText = "맞는 항목이 없어요.",
  allowCustom = false,
  invalid = false,
  maxLength,
  id,
  "aria-label": ariaLabel,
  className,
}: {
  /** allowCustom으로 새로 입력할 때 글자 수 제한(서버 검증과 같은 값) */
  maxLength?: number
  options: ComboboxOption[]
  value: string
  onChange: (value: string) => void
  placeholder?: string
  emptyText?: string
  /** 목록에 없는 값도 입력할 수 있게(결제수단처럼). 검색어 그대로가 값이 된다 */
  allowCustom?: boolean
  /** 필수값 누락 등 오류 표시(빨간 테두리) */
  invalid?: boolean
  id?: string
  "aria-label"?: string
  className?: string
}) {
  const listId = React.useId()
  const inputRef = React.useRef<HTMLInputElement>(null)
  const listRef = React.useRef<HTMLDivElement>(null)
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [active, setActive] = React.useState(0)

  const selected = options.find((o) => o.value === value) ?? (allowCustom && value ? { value, label: value } : undefined)

  /** 검색어로 거른 목록 + (allowCustom이고 같은 이름이 없으면) "“검색어” 새로 입력" */
  const listFor = (q: string): ComboboxOption[] => {
    const list = options.filter((o) => matches(o.label, q))
    const typed = q.trim()
    if (allowCustom && typed && !options.some((o) => o.label === typed)) {
      list.push({ value: typed, label: `“${typed}” 새로 입력`, group: CUSTOM_GROUP })
    }
    return list
  }
  const filtered = open ? listFor(query) : []

  const show = (q = "") => {
    setQuery(q)
    const list = listFor(q)
    const at = q ? 0 : Math.max(0, list.findIndex((o) => o.value === value))
    setActive(at)
    setOpen(true)
  }

  const choose = (o: ComboboxOption) => {
    onChange(o.value)
    setOpen(false)
    setQuery("")
  }

  // 키보드로 고른 항목이 보이게 스크롤
  React.useEffect(() => {
    if (!open) return
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: "nearest" })
  }, [active, open])

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault()
      if (!open) return show()
      const step = e.key === "ArrowDown" ? 1 : -1
      setActive((i) => (filtered.length ? (i + step + filtered.length) % filtered.length : 0))
    } else if (e.key === "Enter") {
      if (open && filtered[active]) {
        e.preventDefault()
        choose(filtered[active])
      }
    } else if (e.key === "Escape" && open) {
      e.preventDefault()
      e.stopPropagation() // 다이얼로그까지 닫히지 않게
      setOpen(false)
      setQuery("")
    }
  }

  return (
    <PopoverPrimitive.Root open={open} onOpenChange={(o) => (o ? show() : setOpen(false))}>
      <PopoverPrimitive.Anchor asChild>
        <div data-slot="combobox" className={cn("relative w-full", className)}>
          <input
            ref={inputRef}
            id={id}
            role="combobox"
            aria-label={ariaLabel}
            aria-expanded={open}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-invalid={invalid || undefined}
            aria-activedescendant={open && filtered[active] ? `${listId}-${active}` : undefined}
            autoComplete="off"
            placeholder={selected ? selected.label : placeholder}
            value={open ? query : (selected?.label ?? "")}
            onChange={(e) => {
              // 닫힌 상태에서는 칸에 고른 항목 이름이 보인다 — 그 뒤에 이어 친 글자만 새 검색어로 쓴다
              const typed = e.target.value
              const shown = selected?.label ?? ""
              const q = !open && shown && typed.startsWith(shown) ? typed.slice(shown.length) : typed
              show(maxLength ? q.slice(0, maxLength) : q)
            }}
            onFocus={() => !open && show()}
            onClick={() => !open && show()}
            onBlur={() => {
              setOpen(false)
              setQuery("")
            }}
            onKeyDown={onKeyDown}
            maxLength={open ? maxLength : undefined}
            className="h-11 w-full min-w-0 border-2 border-input bg-transparent pr-9 pl-3 text-base outline-none placeholder:text-muted-foreground focus-visible:border-ring aria-invalid:border-destructive md:text-sm"
          />
          <ChevronDownIcon aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-mut" />
        </div>
      </PopoverPrimitive.Anchor>
      <PopoverPrimitive.Portal>
        <PopoverPrimitive.Content
          align="start"
          sideOffset={4}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onCloseAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={(e) => {
            if (inputRef.current?.contains(e.target as Node)) e.preventDefault()
          }}
          className="z-50 w-(--radix-popover-trigger-width) min-w-[12rem] border-2 border-line bg-popover text-popover-foreground"
        >
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            onMouseDown={(e) => e.preventDefault()} // 스크롤·클릭해도 입력 칸 포커스 유지(닫히지 않게)
            className="max-h-[min(60vh,22rem)] overflow-y-auto"
          >
            {filtered.length === 0 && <p className="m-0 px-3 py-3 text-sm whitespace-pre-line text-mut">{emptyText}</p>}
            {filtered.map((o, i) => {
              const header = o.group && o.group !== filtered[i - 1]?.group ? o.group : null
              return (
                <React.Fragment key={o.value}>
                  {header && (
                    <div role="presentation" className="bg-soft px-3 py-1 text-xs font-bold text-mut">
                      {header}
                    </div>
                  )}
                  <div
                    id={`${listId}-${i}`}
                    data-index={i}
                    role="option"
                    aria-selected={o.value === value}
                    onMouseEnter={() => setActive(i)}
                    onClick={() => choose(o)}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-center px-3 text-base md:text-sm",
                      i === active && "bg-soft",
                      o.value === value && "font-bold"
                    )}
                  >
                    {o.label}
                  </div>
                </React.Fragment>
              )
            })}
          </div>
        </PopoverPrimitive.Content>
      </PopoverPrimitive.Portal>
    </PopoverPrimitive.Root>
  )
}

export { Combobox }
