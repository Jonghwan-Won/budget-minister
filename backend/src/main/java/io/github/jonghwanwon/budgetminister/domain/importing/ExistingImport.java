package io.github.jonghwanwon.budgetminister.domain.importing;

import java.time.LocalDate;
import java.time.LocalTime;
import java.util.UUID;

/** 비교 대상: 내 개인 가계부의 가져온 내역(bk_* 있음, 숨김 포함). 순서 = 먼저 들어온 순 */
public record ExistingImport(
        UUID id, LocalDate date, LocalTime time, String bkType, String bkCategory, long bkRawAmount,
        String paymentMethod, String description) {}
