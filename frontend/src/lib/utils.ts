import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/** 조건부 클래스 + Tailwind 충돌 정리 (shadcn/ui 공용) */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
