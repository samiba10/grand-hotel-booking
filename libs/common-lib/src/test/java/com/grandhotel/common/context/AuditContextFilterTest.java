package com.grandhotel.common.context;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import java.util.HashMap;
import java.util.Map;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.core.Ordered;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

class AuditContextFilterTest {

  private final AuditContextFilter filter = new AuditContextFilter();
  private final MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/bookings/1");
  private final MockHttpServletResponse response = new MockHttpServletResponse();
  /** What the MDC held while the rest of the chain ran. */
  private final Map<String, String> seen = new HashMap<>();
  private final FilterChain recordingChain = (req, res) -> seen.putAll(MDC.getCopyOfContextMap());

  @AfterEach
  void clear() {
    MDC.clear();
  }

  @Test
  void idsFromTheGatewayGoIntoTheMdcAndBackInTheResponse() throws Exception {
    request.addHeader(RequestContext.TRANSACTION_ID_HEADER, "BOOKING_READ-1234-abcd");
    request.addHeader(RequestContext.TRANSACTION_TYPE_HEADER, "BOOKING_READ");
    request.addHeader(RequestContext.SESSION_ID_HEADER, "session-0001");

    filter.doFilter(request, response, recordingChain);

    assertThat(seen)
        .containsEntry(RequestContext.MDC_TX_ID, "BOOKING_READ-1234-abcd")
        .containsEntry(RequestContext.MDC_TX_TYPE, "BOOKING_READ")
        .containsEntry(RequestContext.MDC_SESSION_ID, "session-0001");
    assertThat(response.getHeader(RequestContext.TRANSACTION_ID_HEADER)).isEqualTo("BOOKING_READ-1234-abcd");
    assertThat(response.getHeader(RequestContext.SESSION_ID_HEADER)).isEqualTo("session-0001");
  }

  @Test
  void aDirectCallWithoutTheGatewayStillGetsTypedIds() throws Exception {
    filter.doFilter(request, response, recordingChain);

    assertThat(seen.get(RequestContext.MDC_TX_TYPE)).isEqualTo(AuditContextFilter.DIRECT);
    assertThat(seen.get(RequestContext.MDC_TX_ID)).startsWith("DIRECT-");
    assertThat(RequestContext.isSafeId(seen.get(RequestContext.MDC_SESSION_ID))).isTrue();
    assertThat(response.getHeader(RequestContext.TRANSACTION_ID_HEADER)).isEqualTo(seen.get(RequestContext.MDC_TX_ID));
  }

  @Test
  void unsafeHeaderValuesAreReplacedNotLogged() throws Exception {
    request.addHeader(RequestContext.TRANSACTION_ID_HEADER, "abcdefgh\nINFO fake line");
    request.addHeader(RequestContext.TRANSACTION_TYPE_HEADER, "drop table");
    request.addHeader(RequestContext.SESSION_ID_HEADER, "<script>alert(1)</script>");

    filter.doFilter(request, response, recordingChain);

    assertThat(seen.get(RequestContext.MDC_TX_TYPE)).isEqualTo(AuditContextFilter.DIRECT);
    assertThat(seen.get(RequestContext.MDC_TX_ID)).startsWith("DIRECT-").doesNotContain("fake");
    assertThat(seen.get(RequestContext.MDC_SESSION_ID)).doesNotContain("script");
  }

  @Test
  void theMdcIsClearedAfterTheRequestEvenOnFailure() {
    FilterChain failing =
        (req, res) -> {
          throw new ServletException("boom");
        };

    assertThatThrownBy(() -> filter.doFilter(request, response, failing)).isInstanceOf(ServletException.class);
    assertThat(MDC.get(RequestContext.MDC_TX_ID)).isNull();
    assertThat(RequestContext.transactionId()).isNull();
    assertThat(RequestContext.sessionId()).isNull();
    assertThat(RequestContext.transactionType()).isNull();
  }

  @Test
  void runsBeforeSpringSecuritySoEvenA401IsTraceable() {
    assertThat(filter.getOrder()).isLessThan(Ordered.HIGHEST_PRECEDENCE + 100).isLessThan(-100);
  }
}
