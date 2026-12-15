import type { Metadata } from "next";
import { Archivo, Noto_Sans_KR } from "next/font/google";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

// next/font는 빌드 때 글꼴을 받아 자체 호스팅한다(실행 중 Google로 요청하지 않음).
const archivo = Archivo({
  variable: "--font-num",
  subsets: ["latin"],
  axes: ["wdth"],
});

const notoSansKr = Noto_Sans_KR({
  variable: "--font-body",
  weight: ["400", "500", "700", "900"],
  preload: false, // 한글 글꼴은 크기가 커서 미리 불러오지 않는다
});

export const metadata: Metadata = {
  title: "가계부장관",
  description: "내 가계부를 쓰고, 함께 볼 사람과는 그룹으로 합쳐 보는 가계부",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${archivo.variable} ${notoSansKr.variable}`}>
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
