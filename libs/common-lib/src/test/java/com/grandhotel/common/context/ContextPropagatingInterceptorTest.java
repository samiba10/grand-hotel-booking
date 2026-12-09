package com.grandhotel.common.context;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.ClientHttpRequestExecution;
import org.springframework.mock.http.client.MockClientHttpRequest;
import org.springframework.mock.http.client.MockClientHttpResponse;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

class ContextPropagatingInterceptorTest {

  private final ContextPropagatingInterceptor interceptor = new ContextPropagatingInterceptor();
  private final AtomicReference<HttpRequest> sent = new AtomicReference<>();
  private final ClientHttpRequestExecution execution =
      (req, body) -> {
        sent.set(req);
        return new MockClientHttpResponse(new byte[0], HttpStatus.OK);
      };

  @AfterEach
  void clear() {
    MDC.clear();
    RequestContextHolder.resetRequestAttributes();
  }

  private MockClientHttpRequest downstreamCall() {
    return new MockClientHttpRequest(HttpMethod.POST, URI.create("http://pricing-service/api/pricing/quotes"));
  }

  @Test
  void forwardsTheAuditContextAndRelaysTheCallersToken() throws Exception {
    MDC.put(RequestContext.MDC_TX_ID, "BOOKING_CREATE-1234-abcd");
    MDC.put(RequestContext.MDC_TX_TYPE, "BOOKING_CREATE");
    MDC.put(RequestContext.MDC_SESSION_ID, "session-0001");
    MockHttpServletRequest incoming = new MockHttpServletRequest();
    incoming.addHeader(HttpHeaders.AUTHORIZATION, "Bearer user-token");
    RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(incoming));

    interceptor.intercept(downstreamCall(), new byte[0], execution);

    HttpHeaders headers = sent.get().getHeaders();
    assertThat(headers.getFirst(RequestContext.TRANSACTION_ID_HEADER)).isEqualTo("BOOKING_CREATE-1234-abcd");
    assertThat(headers.getFirst(RequestContext.TRANSACTION_TYPE_HEADER)).isEqualTo("BOOKING_CREATE");
    assertThat(headers.getFirst(RequestContext.SESSION_ID_HEADER)).isEqualTo("session-0001");
    assertThat(headers.getFirst(HttpHeaders.AUTHORIZATION)).isEqualTo("Bearer user-token");
  }

  @Test
  void anExplicitAuthorizationHeaderIsNotOverwritten() throws Exception {
    MockHttpServletRequest incoming = new MockHttpServletRequest();
    incoming.addHeader(HttpHeaders.AUTHORIZATION, "Bearer user-token");
    RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(incoming));
    MockClientHttpRequest call = downstreamCall();
    call.getHeaders().set(HttpHeaders.AUTHORIZATION, "Bearer explicit");

    interceptor.intercept(call, new byte[0], execution);

    assertThat(sent.get().getHeaders().getFirst(HttpHeaders.AUTHORIZATION)).isEqualTo("Bearer explicit");
  }

  @Test
  void outsideAnHttpRequestNothingIsInvented() throws Exception {
    MDC.put(RequestContext.MDC_SESSION_ID, " ");

    interceptor.intercept(downstreamCall(), new byte[0], execution);

    HttpHeaders headers = sent.get().getHeaders();
    assertThat(headers.containsHeader(HttpHeaders.AUTHORIZATION)).isFalse();
    assertThat(headers.containsHeader(RequestContext.TRANSACTION_ID_HEADER)).isFalse();
    assertThat(headers.containsHeader(RequestContext.SESSION_ID_HEADER)).isFalse();
  }
}
