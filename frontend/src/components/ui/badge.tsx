import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

// 배지(UI_GUIDE.md): 상태·구분을 짧게 표시하는 글자 칩. 누르는 용도가 아니다(누르면 Button/Segmented).
// variant — solid(검정 채움·저축성·나) · outline(기본 테두리) · signal(변동·경고) · alert(예산 초과 등 위험 — 빨강 채움) · fixed(고정) · muted(수입·보조)
const badgeVariants = cva(
  "inline-flex w-fit shrink-0 items-center justify-center gap-1 border-2 px-[7px] py-px text-xs font-bold whitespace-nowrap [&>svg]:pointer-events-none [&>svg]:size-3",
  {
    variants: {
      variant: {
        solid: "border-ink bg-ink text-background",
        outline: "border-line text-foreground",
        signal: "border-signal text-signal",
        alert: "border-signal bg-signal text-background",
        fixed: "border-fixed bg-fixed/35 text-foreground",
        muted: "border-grey text-mut",
      },
    },
    defaultVariants: {
      variant: "outline",
    },
  }
)

function Badge({
  className,
  variant = "outline",
  asChild = false,
  ...props
}: React.ComponentProps<"span"> &
  VariantProps<typeof badgeVariants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot.Root : "span"

  return (
    <Comp
      data-slot="badge"
      data-variant={variant}
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  )
}

export { Badge, badgeVariants }
