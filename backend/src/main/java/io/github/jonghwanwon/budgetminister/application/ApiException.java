package io.github.jonghwanwon.budgetminister.application;

import org.springframework.http.HttpStatus;

/** 06_API_명세.md 3절 오류 코드로 응답할 예외. message는 사용자에게 보여 줄 한국어 문구 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String code;
    private final transient Object details;

    public ApiException(HttpStatus status, String code, String message) {
        this(status, code, message, null);
    }

    public ApiException(HttpStatus status, String code, String message, Object details) {
        super(message);
        this.status = status;
        this.code = code;
        this.details = details;
    }

    public HttpStatus status() {
        return status;
    }

    public String code() {
        return code;
    }

    public Object details() {
        return details;
    }
}
