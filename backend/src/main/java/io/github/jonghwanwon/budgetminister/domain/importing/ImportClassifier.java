package io.github.jonghwanwon.budgetminister.domain.importing;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * 기존 내역과 비교 — classify (05_엑셀가져오기_설계.md 4절).
 * <ol>
 *   <li>정확 키(날짜·시간·뱅샐 타입·원본 금액·결제수단·내용)가 파일 안에서 n번째로 나온 행은 기존의 n번째 같은 키 내역과 짝짓는다.
 *       뱅샐 대분류가 다르면 변경, 같으면 중복.</li>
 *   <li>짝이 없으면 느슨 키(날짜·시간·원본 금액·결제수단)가 같고 아직 안 쓴 기존 내역이 있을 때 의심(가맹점명 변경).</li>
 *   <li>그 외 mapRow 결과가 제외면 제외, 아니면 신규.</li>
 * </ol>
 * 정확 키를 모든 행에 먼저 짝지은 뒤 느슨 키를 본다 — 뒤 행의 정확한 짝을 앞 행의 의심이 가로채지 않게.
 */
public final class ImportClassifier {

    private ImportClassifier() {}

    public record Judgement(ImportStatus status, ExistingImport existing) {}

    public static List<Judgement> classify(List<RawRow> rows, List<MappedRow> mapped, List<ExistingImport> existing) {
        Map<ExactKey, Deque<ExistingImport>> exact = new HashMap<>();
        Map<LooseKey, List<ExistingImport>> loose = new HashMap<>();
        for (ExistingImport e : existing) {
            exact.computeIfAbsent(ExactKey.of(e), k -> new ArrayDeque<>()).addLast(e);
            loose.computeIfAbsent(LooseKey.of(e), k -> new ArrayList<>()).add(e);
        }

        Set<UUID> used = new HashSet<>();
        Judgement[] result = new Judgement[rows.size()];
        for (int i = 0; i < rows.size(); i++) {
            RawRow r = rows.get(i);
            ExistingImport pair = poll(exact.get(ExactKey.of(r)));
            if (pair == null) continue;
            used.add(pair.id());
            ImportStatus s = pair.bkCategory().equals(r.cat()) ? ImportStatus.DUPLICATE : ImportStatus.CHANGED;
            result[i] = new Judgement(s, pair);
        }
        for (int i = 0; i < rows.size(); i++) {
            if (result[i] != null) continue;
            RawRow r = rows.get(i);
            ExistingImport suspect = loose.getOrDefault(LooseKey.of(r), List.of()).stream()
                    .filter(e -> !used.contains(e.id()) && !e.description().equals(r.desc()))
                    .findFirst()
                    .orElse(null);
            if (suspect != null) {
                used.add(suspect.id());
                result[i] = new Judgement(ImportStatus.SUSPECT, suspect);
            } else {
                result[i] = new Judgement(mapped.get(i).excluded() ? ImportStatus.EXCLUDED : ImportStatus.NEW, null);
            }
        }
        return List.of(result);
    }

    private static ExistingImport poll(Deque<ExistingImport> q) {
        return q == null ? null : q.pollFirst();
    }

    private record ExactKey(LocalDate d, LocalTime t, String type, long raw, String pay, String desc) {
        static ExactKey of(RawRow r) {
            return new ExactKey(r.d(), r.t(), r.type(), r.raw(), r.pay(), r.desc());
        }

        static ExactKey of(ExistingImport e) {
            return new ExactKey(e.date(), e.time(), e.bkType(), e.bkRawAmount(), e.paymentMethod(), e.description());
        }
    }

    private record LooseKey(LocalDate d, LocalTime t, long raw, String pay) {
        static LooseKey of(RawRow r) {
            return new LooseKey(r.d(), r.t(), r.raw(), r.pay());
        }

        static LooseKey of(ExistingImport e) {
            return new LooseKey(e.date(), e.time(), e.bkRawAmount(), e.paymentMethod());
        }
    }
}
