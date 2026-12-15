package io.github.jonghwanwon.budgetminister.domain.ledger;

import java.util.UUID;

/** 소분류 하나와 그 대분류 정보. 분류 체계({@link Taxonomy})의 원소. */
public record CategoryRef(UUID id, UUID groupId, String groupName, GroupType groupType, String name, Nature nature) {}
