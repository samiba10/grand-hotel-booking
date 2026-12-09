package com.grandhotel.common.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.grandhotel.common.context.RequestContext;
import com.grandhotel.common.exception.BadRequestException;
import com.grandhotel.common.exception.ConflictException;
import com.grandhotel.common.exception.ForbiddenException;
import com.grandhotel.common.exception.NotFoundException;
import com.grandhotel.common.exception.ServiceUnavailableException;
import com.grandhotel.common.exception.UnauthorizedException;
import java.util.List;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.core.MethodParameter;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.validation.BeanPropertyBindingResult;
import org.springframework.validation.FieldError;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;

/** Every exception maps to one status and the single ApiError contract, with the transaction id. */
class GlobalExceptionHandlerTest {

  private final GlobalExceptionHandler handler = new GlobalExceptionHandler();
  private final MockHttpServletRequest req = new MockHttpServletRequest("POST", "/api/bookings");

  @BeforeEach
  void context() {
    MDC.put(RequestContext.MDC_TX_ID, "BOOKING_CREATE-1234-abcd");
  }

  @AfterEach
  void clear() {
    MDC.clear();
  }

  private static void assertError(ResponseEntity<ApiError> res, int status, String message) {
    assertThat(res.getStatusCode().value()).isEqualTo(status);
    ApiError body = res.getBody();
    assertThat(body).isNotNull();
    assertThat(body.status()).isEqualTo(status);
    assertThat(body.message()).isEqualTo(message);
    assertThat(body.path()).isEqualTo("/api/bookings");
    assertThat(body.transactionId()).isEqualTo("BOOKING_CREATE-1234-abcd");
    assertThat(body.timestamp()).isNotNull();
  }

  @Test
  void businessExceptionsKeepTheirMessage() {
    assertError(handler.notFound(new NotFoundException("Booking 9 not found"), req), 404, "Booking 9 not found");
    assertError(handler.conflict(new ConflictException("Room 105 is taken"), req), 409, "Room 105 is taken");
    assertError(handler.badRequest(new BadRequestException("checkOut must be after checkIn"), req), 400, "checkOut must be after checkIn");
    assertError(handler.unauthorized(new UnauthorizedException("Bad credentials"), req), 401, "Bad credentials");
    assertError(handler.forbidden(new ForbiddenException("Not your booking"), req), 403, "Not your booking");
    assertError(
        handler.unavailable(new ServiceUnavailableException("Pricing is unavailable", new RuntimeException("timeout")), req),
        503,
        "Pricing is unavailable");
  }

  @Test
  void methodSecurityDenialsBecomeA403WithAFixedMessage() {
    // The AccessDeniedException's own message is not exposed: the handler doesn't even take it.
    assertError(handler.accessDenied(req), 403, "You do not have permission for this action");
  }

  @Test
  void requestShapeProblemsAre400s() throws Exception {
    assertError(handler.unreadable(req), 400, "Malformed request body");
    assertError(
        handler.missingParam(new MissingServletRequestParameterException("checkin", "LocalDate"), req),
        400,
        "Missing parameter: checkin");
    MethodParameter param = new MethodParameter(Fixture.class.getDeclaredMethod("get", Long.class), 0);
    assertError(
        handler.typeMismatch(new MethodArgumentTypeMismatchException("abc", Long.class, "id", param, null), req),
        400,
        "Invalid value for parameter: id");
  }

  @Test
  void validationErrorsListEveryFieldSorted() throws Exception {
    var binding = new BeanPropertyBindingResult(new Object(), "createBooking");
    binding.addError(new FieldError("createBooking", "roomId", "must not be null"));
    binding.addError(new FieldError("createBooking", "checkIn", "must not be null"));
    MethodParameter param = new MethodParameter(Fixture.class.getDeclaredMethod("get", Long.class), 0);

    var res = handler.validation(new MethodArgumentNotValidException(param, binding), req);

    assertError(res, 400, "Validation failed");
    assertThat(res.getBody().details()).isEqualTo(List.of("checkIn: must not be null", "roomId: must not be null"));
  }

  @Test
  void frameworkErrorsKeepTheirOwnStatus() {
    assertError(handler.unexpected(new HttpRequestMethodNotSupportedException("PATCH"), req), 405, "Method Not Allowed");
  }

  @Test
  void unexpectedErrorsNeverLeakInternals() {
    var res = handler.unexpected(new IllegalStateException("SQL: select * from secrets"), req);

    assertError(res, 500, "Unexpected error");
    assertThat(res.getBody().message()).doesNotContain("SQL");
  }

  @SuppressWarnings("unused")
  static class Fixture {
    void get(Long id) {}
  }
}
