package io.github.jonghwanwon.budgetminister.api;

import io.github.jonghwanwon.budgetminister.application.ledger.CategoryCommandService;
import io.github.jonghwanwon.budgetminister.application.ledger.CategoryCommandService.CategoryUpdated;
import io.github.jonghwanwon.budgetminister.application.ledger.CategoryCommandService.Created;
import io.github.jonghwanwon.budgetminister.application.ledger.CategoryCommandService.Deleted;
import io.github.jonghwanwon.budgetminister.application.ledger.CategoryCommandService.Merged;
import io.github.jonghwanwon.budgetminister.application.ledger.CategoryQueryService;
import io.github.jonghwanwon.budgetminister.application.ledger.CategoryQueryService.CategoryGroupView;
import io.github.jonghwanwon.budgetminister.domain.ledger.CategoryPlans;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** 항목 관리 (06_API_명세.md: /categories, /category-groups — FR-CAT-01~08). 내 개인 가계부만 */
@RestController
@RequestMapping("/api/v1")
public class CategoryController {

    public record CreateGroupRequest(@NotBlank @Size(max = CategoryPlans.NAME_MAX) String name, @NotBlank String type) {}

    public record RenameRequest(@NotBlank @Size(max = CategoryPlans.NAME_MAX) String name) {}

    public record MoveRequest(@NotBlank String direction) {}

    public record CreateCategoryRequest(@NotNull UUID groupId, @NotBlank @Size(max = CategoryPlans.NAME_MAX) String name) {}

    /** 이름·구분 중 바꿀 것만(null이면 그대로) */
    public record UpdateCategoryRequest(@Size(max = CategoryPlans.NAME_MAX) String name, String nature) {}

    private final CategoryQueryService query;
    private final CategoryCommandService command;

    public CategoryController(CategoryQueryService query, CategoryCommandService command) {
        this.query = query;
        this.command = command;
    }

    @GetMapping("/categories")
    public List<CategoryGroupView> categories() {
        return query.groups();
    }

    // ----- 대분류

    @PostMapping("/category-groups")
    @ResponseStatus(HttpStatus.CREATED)
    public Created createGroup(@Valid @RequestBody CreateGroupRequest req) {
        return command.createGroup(req.name(), req.type());
    }

    @PatchMapping("/category-groups/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void renameGroup(@PathVariable UUID id, @Valid @RequestBody RenameRequest req) {
        command.renameGroup(id, req.name());
    }

    @PostMapping("/category-groups/{id}/move")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void moveGroup(@PathVariable UUID id, @Valid @RequestBody MoveRequest req) {
        command.moveGroup(id, req.direction());
    }

    @PostMapping("/category-groups/{id}/merge-into/{targetId}")
    public Merged mergeGroup(@PathVariable UUID id, @PathVariable UUID targetId) {
        return command.mergeGroup(id, targetId);
    }

    @DeleteMapping("/category-groups/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteGroup(@PathVariable UUID id) {
        command.deleteGroup(id);
    }

    // ----- 소분류

    @PostMapping("/categories")
    @ResponseStatus(HttpStatus.CREATED)
    public Created createCategory(@Valid @RequestBody CreateCategoryRequest req) {
        return command.createCategory(req.groupId(), req.name());
    }

    @PatchMapping("/categories/{id}")
    public CategoryUpdated updateCategory(@PathVariable UUID id, @Valid @RequestBody UpdateCategoryRequest req) {
        return command.updateCategory(id, req.name(), req.nature());
    }

    @PostMapping("/categories/{id}/move")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void moveCategory(@PathVariable UUID id, @Valid @RequestBody MoveRequest req) {
        command.moveCategory(id, req.direction());
    }

    @DeleteMapping("/categories/{id}")
    public Deleted deleteCategory(@PathVariable UUID id, @RequestParam(required = false) UUID moveTo) {
        return command.deleteCategory(id, moveTo);
    }
}
