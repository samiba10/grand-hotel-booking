package com.grandhotel.common.context;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;
import org.junit.jupiter.api.Test;

class RequestContextTest {

  @Test
  void transactionIdIsTypedAndUnique() {
    String a = RequestContext.newTransactionId("BOOKING_CREATE");
    String b = RequestContext.newTransactionId("BOOKING_CREATE");

    assertThat(a).startsWith("BOOKING_CREATE-").isNotEqualTo(b);
    UUID.fromString(a.substring("BOOKING_CREATE-".length())); // the rest is a UUID
    assertThat(RequestContext.isSafeId(a)).isTrue();
  }

  @Test
  void sessionIdIsAUuid() {
    String id = RequestContext.newSessionId();
    assertThat(UUID.fromString(id).toString()).isEqualTo(id);
    assertThat(RequestContext.isSafeId(id)).isTrue();
  }

  @Test
  void idsThatCouldInjectIntoLogsAreRejected() {
    assertThat(RequestContext.isSafeId(null)).isFalse();
    assertThat(RequestContext.isSafeId("short")).isFalse();
    assertThat(RequestContext.isSafeId("x".repeat(101))).isFalse();
    assertThat(RequestContext.isSafeId("abcdefgh\nFAKE-LOG-LINE")).isFalse();
    assertThat(RequestContext.isSafeId("abc def ghi")).isFalse();
    assertThat(RequestContext.isSafeId("abc;rm -rf")).isFalse();
    assertThat(RequestContext.isSafeId("AUTH_LOGIN-1234.5678:abcd")).isTrue();
  }

  @Test
  void transactionTypesAreUpperCaseNames() {
    assertThat(RequestContext.isSafeType("BOOKING_CREATE")).isTrue();
    assertThat(RequestContext.isSafeType("booking_create")).isFalse();
    assertThat(RequestContext.isSafeType("A")).isFalse();
    assertThat(RequestContext.isSafeType("BOOKING CREATE")).isFalse();
    assertThat(RequestContext.isSafeType(null)).isFalse();
  }
}
