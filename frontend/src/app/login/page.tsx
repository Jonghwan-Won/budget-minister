import type { Metadata } from "next";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "로그인 · 가계부장관" };

// SCR-00 로그인 (04_화면설계서.md 1-1절). 로그인 처리는 백엔드(Spring Security)가 맡는다.
export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center border-t-[10px] border-line p-4">
      <div className="grid w-full max-w-[360px] gap-3">
        <h1 className="m-0 text-[clamp(30px,8vw,44px)] leading-tight font-black tracking-tight">가계부장관</h1>
        <p className="text-[13px] text-mut">내 가계부를 쓰고, 함께 볼 사람과는 그룹으로 합쳐 보는 가계부</p>
        <Button asChild>
          <a href="/api/oauth2/authorization/google">Google로 계속하기</a>
        </Button>
        <p className="text-[13px] text-mut">백엔드 연결 전이라 아직 동작하지 않아요.</p>
      </div>
    </main>
  );
}
