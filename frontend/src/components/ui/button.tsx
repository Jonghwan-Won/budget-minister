import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/utils"
import { Slot } from "radix-ui"

// 버튼 기준(UI_GUIDE.md): 모든 크기 최소 높이 44px, 2px 테두리, 모서리 0.
// variant — default(주 버튼, 검정 채움) · outline(보조) · ghost(테두리 없는 보조) · destructive(삭제·되돌리기) · link(글자 링크)
// size    — default(44px) · sm(44px, 좁은 여백·작은 글자) · lg(52px) · icon(44×44)
const buttonVariants = cva(
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 border-2 font-bold whitespace-nowrap outline-none focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "border-line bg-primary text-primary-foreground hover:bg-primary/85",
        outline: "border-line bg-background text-foreground hover:bg-soft",
        ghost: "border-transparent bg-transparent text-foreground hover:bg-soft",
        destructive: "border-signal bg-background text-signal hover:bg-signal hover:text-background",
        link: "min-h-0 border-transparent px-0 text-foreground underline underline-offset-4 hover:text-signal",
      },
      size: {
        default: "min-h-11 px-4 text-base has-[>svg]:px-3",
        sm: "min-h-11 px-3 text-sm has-[>svg]:px-2.5",
        lg: "min-h-13 px-6 text-base",
        icon: "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
