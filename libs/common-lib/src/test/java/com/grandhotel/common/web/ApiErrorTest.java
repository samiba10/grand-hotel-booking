package com.grandhotel.common.web;

import static org.assertj.core.api.Assertions.assertThat;

import com.grandhotel.common.context.RequestContext;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;

class ApiErrorTest {

  @AfterEach
  void clear() {
    MDC.clear();
  }

  @Test
  void servletErrorsTakeTheTransactionIdFromTheMdc() {
    MDC.put(RequestContext.MDC_TX_ID, "GUEST_READ-1234-abcd");

    ApiError error = ApiError.of(403, "Forbidden", "Not yours", "/api/guests/2");

    assertThat(error.transactionId()).isEqualTo("GUEST_READ-1234-abcd");
    assertThat(error.details()).isEmpty();
  }

  @Test
  void reactiveErrorsCarryAnExplicitTransactionId() {
    ApiError error = ApiError.withTransaction(429, "Too Many Requests", "Slow down", "/api/rooms", "ROOM_AVAILABILITY-1");

    assertThat(error.transactionId()).isEqualTo("ROOM_AVAILABILITY-1");
    assertThat(error.status()).isEqualTo(429);
    assertThat(error.timestamp()).isNotNull();
  }
}
