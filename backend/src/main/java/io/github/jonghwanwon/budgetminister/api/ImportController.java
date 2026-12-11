package io.github.jonghwanwon.budgetminister.api;

import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.ApplyResult;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.Batch;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.Decision;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.Preview;
import io.github.jonghwanwon.budgetminister.application.importing.ImportModels.UndoResult;
import io.github.jonghwanwon.budgetminister.application.importing.ImportService;
import io.github.jonghwanwon.budgetminister.domain.importing.RawRow;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.LocalTime;
import java.util.List;
import java.util.UUID;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 엑셀 가져오기 (06_API_명세.md 2.8~2.10). 원본 파일은 받지 않고 브라우저가 읽은 행만 받는다 */
@RestController
@RequestMapping("/api/v1/imports")
public class ImportController {

    static final int MAX_ROWS = 20_000;

    /** 브라우저가 엑셀에서 읽은 한 행 (05장 2절 RawRow) */
    public record RowDto(
            @NotNull LocalDate d, LocalTime t, @Size(max = 20) String type, @Size(max = 100) String cat,
            @Size(max = 500) String desc, long raw, @Size(max = 200) String pay, @Size(max = 1000) String memo) {

        RawRow toRaw() {
            return new RawRow(d, t, type, cat, desc, raw, pay, memo);
        }
    }

    public record PreviewRequest(@NotNull @Size(max = MAX_ROWS) List<@Valid @NotNull RowDto> rows) {}

    public record ApplyRequest(
            @Size(max = 200) String fileName, @NotBlank String basis,
            @NotNull @Size(max = MAX_ROWS) List<@Valid @NotNull RowDto> rows, List<Decision> decisions) {}

    private final ImportService imports;

    public ImportController(ImportService imports) {
        this.imports = imports;
    }

    @PostMapping("/preview")
    public Preview preview(@Valid @RequestBody PreviewRequest req) {
        return imports.preview(req.rows().stream().map(RowDto::toRaw).toList());
    }

    @PostMapping
    public ApplyResult apply(@Valid @RequestBody ApplyRequest req) {
        return imports.apply(req.fileName(), req.basis(), req.rows().stream().map(RowDto::toRaw).toList(), req.decisions());
    }

    @GetMapping
    public List<Batch> batches() {
        return imports.batches();
    }

    /** 가져온 뒤 고친 내역이 있으면 409 EDITED_AFTER_IMPORT — 확인 후 force=true로 다시 */
    @PostMapping("/{batchId}/undo")
    public UndoResult undo(@PathVariable UUID batchId, @RequestParam(defaultValue = "false") boolean force) {
        return imports.undo(batchId, force);
    }
}
