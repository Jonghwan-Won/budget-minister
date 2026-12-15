"use client"

import * as React from "react"
import { cn } from "@/lib/utils"
import { Tabs as TabsPrimitive } from "radix-ui"

// 탭(UI_GUIDE.md): 화면 안에서 내용을 바꾸는 탭. 상단 화면 이동(TopTabs)과 같은 모양 —
// 아래 2px 괘선, 고른 탭은 검정 글자 + 4px 시그널 레드 밑줄.

function Tabs({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Root>) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-4", className)}
      {...props}
    />
  )
}

function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "flex overflow-x-auto border-b-2 border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden",
        className
      )}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "-mb-0.5 inline-flex min-h-11 flex-none cursor-pointer items-center gap-1.5 border-b-4 border-transparent px-4 font-bold whitespace-nowrap text-mut outline-none hover:text-ink focus-visible:outline-3 focus-visible:-outline-offset-3 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-40 data-[state=active]:border-signal data-[state=active]:text-ink [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className
      )}
      {...props}
    />
  )
}

function TabsContent({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return (
    <TabsPrimitive.Content
      data-slot="tabs-content"
      className={cn("outline-none", className)}
      {...props}
    />
  )
}

/** 탭 모양 클래스 — next/link로 화면을 이동하는 탭(TopTabs)에서 같은 모양을 쓰려고 내보낸다 */
const tabTriggerClass =
  "-mb-0.5 inline-flex min-h-11 flex-none items-center border-b-4 border-transparent px-3 font-bold whitespace-nowrap text-mut no-underline sm:px-4 hover:text-ink aria-[current=page]:border-signal aria-[current=page]:text-ink"

export { Tabs, TabsList, TabsTrigger, TabsContent, tabTriggerClass }
