package io.github.jonghwanwon.budgetminister.api;

import io.github.jonghwanwon.budgetminister.application.ApiException;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** 오류 응답 형식 {code, message, details} (06_API_명세.md 3절) */
@RestControllerAdvice
public class ApiExceptionHandler {

    public record ErrorBody(String code, String message, Object details) {}

    public record FieldProblem(String field, String message) {}

    @ExceptionHandler(ApiException.class)
    ResponseEntity<ErrorBody> api(ApiException e) {
        return ResponseEntity.status(e.status()).body(new ErrorBody(e.code(), e.getMessage(), e.details()));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ErrorBody> invalid(MethodArgumentNotValidException e) {
        List<FieldProblem> details = e.getBindingResult().getFieldErrors().stream()
                .map(f -> new FieldProblem(f.getField(), f.getDefaultMessage()))
                .toList();
        boolean tooMany = e.getBindingResult().getFieldErrors().stream().anyMatch(f -> f.getField().equals("rows") && "Size".equals(f.getCode()));
        if (tooMany) {
            return ResponseEntity.status(HttpStatus.CONTENT_TOO_LARGE)
                    .body(new ErrorBody("PAYLOAD_TOO_LARGE", "한 번에 2만 행까지 가져올 수 있어요.", null));
        }
        return ResponseEntity.badRequest().body(new ErrorBody("VALIDATION_ERROR", "입력값을 확인해 주세요.", details));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ErrorBody> unreadable(HttpMessageNotReadableException e) {
        return ResponseEntity.badRequest().body(new ErrorBody("VALIDATION_ERROR", "요청 형식이 올바르지 않아요.", null));
    }
}
