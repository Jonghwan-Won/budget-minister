# 가계부장관 — frontend

Next.js 16 (App Router, TypeScript) · Node 26 · Yarn 4

```bash
yarn install --immutable
cp .env.example .env.local   # API_ORIGIN=http://localhost:8080
yarn dev                     # http://127.0.0.1:3000 — 이 PC에서만 열림 (/api/* → 백엔드로 프록시)
yarn test                    # Vitest
yarn lint
yarn build
```

화면 전용 앱이다. 데이터는 모두 백엔드 `/api/v1/*`에서 가져온다. 개발 규칙은 저장소 루트의 `CLAUDE.md`를 따른다.
