"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";

/**
 * 한 줄 말줄임(…) 글자. 잘린 글자를 볼 수 있게 PC는 마우스를 올리면(title) 전체가 뜨고,
 * 모바일은 누르면 줄바꿈해 펼친다(다시 누르면 접힘). 누르는 동작이 따로 있는 줄(내역 줄 등)에는 쓰지 말고 title만 단다.
 */
export function Clip({ children, className }: { children: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <span title={children} onClick={() => setOpen((o) => !o)} className={cn(open ? "break-all whitespace-normal" : "truncate", className)}>
      {children}
    </span>
  );
}
