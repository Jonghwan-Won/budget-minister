package io.github.jonghwanwon.budgetminister.domain.importing;

import java.util.Locale;

/** 미리보기 행 상태: 신규 · 변경 · 의심 · 제외 · 중복 (05_엑셀가져오기_설계.md 4절) */
public enum ImportStatus {
    NEW(true, true),
    CHANGED(true, true),
    SUSPECT(true, true),
    /** 기본 체크: 내역에 이체(회색, 집계 제외)로 남긴다. 체크를 풀면 숨김 */
    EXCLUDED(true, true),
    DUPLICATE(false, false);

    private final boolean selectable;
    private final boolean selectedByDefault;

    ImportStatus(boolean selectable, boolean selectedByDefault) {
        this.selectable = selectable;
        this.selectedByDefault = selectedByDefault;
    }

    public boolean selectable() {
        return selectable;
    }

    public boolean selectedByDefault() {
        return selectedByDefault;
    }

    public String json() {
        return name().toLowerCase(Locale.ROOT);
    }
}
