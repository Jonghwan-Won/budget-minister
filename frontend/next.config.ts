import type { NextConfig } from "next";

// 개발: /api/* 를 Spring Boot(기본 localhost:8080)로 프록시한다.
// 운영: Tailscale serve가 /api/* 를 백엔드로 보내므로 API_ORIGIN을 비워 두면 rewrite가 생기지 않는다.
const apiOrigin = process.env.API_ORIGIN;

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Docker 이미지 빌드(CI, Linux)에서만 standalone 출력. Windows 로컬 빌드는 심볼릭 링크 권한 문제를 피하려고 끈다.
  output: process.env.NEXT_STANDALONE === "1" ? "standalone" : undefined,
  poweredByHeader: false,
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"] },
    },
  },
  async rewrites() {
    if (!apiOrigin) return [];
    return [{ source: "/api/:path*", destination: `${apiOrigin}/api/:path*` }];
  },
};

export default nextConfig;
