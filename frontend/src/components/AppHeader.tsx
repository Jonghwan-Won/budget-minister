import Link from "next/link";

/**
 * 화면 맨 위 틀(실제 화면·데모·UI 가이드 공용): 굵은 상단 괘선 → 제목(누르면 첫 화면) + 한 줄 정보 + 오른쪽 버튼 → 아래 탭.
 * meta는 "·"로 이어 보이는 짧은 정보 조각들. 좁은 화면에서는 조각 단위로 줄을 바꾼다(글자 중간에서 끊기지 않게).
 */
export function AppHeader({
  home = "/",
  meta,
  actions,
  children,
}: {
  /** 제목을 누르면 갈 곳(데모는 /demo) */
  home?: string;
  meta: React.ReactNode[];
  actions?: React.ReactNode;
  /** 제목 아래 탭(TopTabs) */
  children?: React.ReactNode;
}) {
  return (
    <header className="border-t-[10px] border-line">
      <div className="band flex flex-wrap items-end justify-between gap-x-6 gap-y-4 pb-0!">
        <div className="grid gap-2">
          <h1 className="m-0 text-[clamp(30px,5vw,48px)] leading-[1.05] font-black tracking-tight">
            <Link href={home} className="no-underline hover:underline hover:decoration-4 hover:underline-offset-4" title="첫 화면으로">
              가계부장관
            </Link>
          </h1>
          {/* 조각 앞마다 · 를 두고 목록을 왼쪽으로 당겨, 줄 맨 앞에 오는 · 는 바깥 틀(overflow-hidden)에 가려지게 한다 */}
          <div className="overflow-hidden">
            <ul className="m-0 -ml-4 flex list-none flex-wrap items-center gap-y-1 p-0 text-[13px] text-mut">
              {meta.map((m, i) => (
                <li
                  key={i}
                  className="relative pl-4 whitespace-nowrap before:absolute before:left-1.5 before:text-grey before:content-['·']"
                >
                  {m}
                </li>
              ))}
            </ul>
          </div>
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children && <div className="band py-0!">{children}</div>}
    </header>
  );
}
