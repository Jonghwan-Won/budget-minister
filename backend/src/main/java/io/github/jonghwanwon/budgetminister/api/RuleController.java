package io.github.jonghwanwon.budgetminister.api;

import io.github.jonghwanwon.budgetminister.application.importing.RuleService;
import io.github.jonghwanwon.budgetminister.application.importing.RuleService.Saved;
import io.github.jonghwanwon.budgetminister.application.ledger.CategoryQueryService;
import io.github.jonghwanwon.budgetminister.application.ledger.CategoryQueryService.CategoryGroupView;
import io.github.jonghwanwon.budgetminister.infra.persistence.mybatis.RuleMapper.RuleView;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** 분류 체계 조회와 분류 규칙 (06_API_명세.md: GET /categories, GET·POST·DELETE /rules) */
@RestController
@RequestMapping("/api/v1")
public class RuleController {

    public record SaveRuleRequest(
            @NotBlank @Size(max = 500) String keyword, String matchType, @NotNull UUID categoryId, String nature) {}

    private final RuleService rules;
    private final CategoryQueryService categories;

    public RuleController(RuleService rules, CategoryQueryService categories) {
        this.rules = rules;
        this.categories = categories;
    }

    @GetMapping("/categories")
    public List<CategoryGroupView> categories() {
        return categories.groups();
    }

    @GetMapping("/rules")
    public List<RuleView> rules() {
        return rules.list();
    }

    @PostMapping("/rules")
    @ResponseStatus(HttpStatus.CREATED)
    public Saved save(@Valid @RequestBody SaveRuleRequest req) {
        return rules.save(req.keyword(), req.matchType(), req.categoryId(), req.nature());
    }

    @DeleteMapping("/rules/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable UUID id) {
        rules.delete(id);
    }
}
