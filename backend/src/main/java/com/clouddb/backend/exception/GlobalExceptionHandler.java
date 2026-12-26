package com.clouddb.backend.exception;

import java.util.LinkedHashMap;
import java.util.Map;

import org.hibernate.exception.ConstraintViolationException;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.server.ResponseStatusException;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler({HttpMessageNotReadableException.class, MethodArgumentTypeMismatchException.class})
    public ResponseEntity<Map<String, String>> handleMalformedRequest(Exception ex) {
        return ResponseEntity.badRequest().body(Map.of("message", "Request không hợp lệ."));
    }

    @ExceptionHandler(DuplicateEmailException.class)
    public ResponseEntity<Map<String, String>>
            handleDuplicateEmail(DuplicateEmailException ex) {

        return ResponseEntity
                .status(HttpStatus.CONFLICT)
                .body(Map.of(
                        "message", ex.getMessage()
                ));
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ResponseEntity<Map<String, String>>
            handleDataIntegrityViolation(
                    DataIntegrityViolationException ex) {

        Throwable cause = ex.getCause();

        while (cause != null) {

            if (cause instanceof ConstraintViolationException violation) {

                String sqlState =
                        violation.getSQLException().getSQLState();

                String constraintName =
                        violation.getConstraintName();

                if ("23505".equals(sqlState)
                    && "users_email_key".equalsIgnoreCase(
                            constraintName)) {

                System.out.println(
                        "[RACE_CONDITION_HANDLER] "
                        + "PostgreSQL UNIQUE email violation detected."
                );

                return ResponseEntity
                        .status(HttpStatus.CONFLICT)
                        .body(Map.of(
                                "message",
                                "Email đã được sử dụng."
                        ));
                }
            }
                if (cause instanceof ConstraintViolationException violation) {

                String sqlState =
                        violation.getSQLException().getSQLState();

                String constraintName =
                        violation.getConstraintName();

                if ("23505".equals(sqlState)
                        && "customer_databases_database_name_key"
                                .equalsIgnoreCase(constraintName)) { System.out.println(
                        "[RACE_CONDITION_HANDLER] "
                        + "PostgreSQL UNIQUE database name violation detected."
                );

                        return ResponseEntity
                                .status(HttpStatus.CONFLICT)
                                .body(Map.of(
                                        "message",
                                        "Tên database đã tồn tại."
                                ));
                }
            }

            cause = cause.getCause();
        }

        // Các lỗi database khác không được coi là email trùng.
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(Map.of("message", "Không thể lưu dữ liệu."));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>>
            handleValidationErrors(MethodArgumentNotValidException ex) {

        Map<String, String> errors = new LinkedHashMap<>();

        ex.getBindingResult()
                .getFieldErrors()
                .forEach(error -> errors.putIfAbsent(
                        error.getField(),
                        error.getDefaultMessage()
                ));

        Map<String, Object> response = new LinkedHashMap<>();

        response.put("message", "Dữ liệu không hợp lệ.");
        response.put("errors", errors);

        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(response);
    }

    @ExceptionHandler(InvalidPasswordException.class)
    public ResponseEntity<Map<String, String>>
            handleInvalidPassword(InvalidPasswordException ex) {

        return ResponseEntity
                .status(HttpStatus.BAD_REQUEST)
                .body(Map.of(
                        "message", ex.getMessage()
                ));
    }
    @ExceptionHandler(ResponseStatusException.class)
        public ResponseEntity<Map<String, String>>
                handleResponseStatusException(ResponseStatusException ex) {

        return ResponseEntity
                .status(ex.getStatusCode())
                .body(Map.of(
                        "message", ex.getReason()
                ));
        }
}