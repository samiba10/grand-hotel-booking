package com.grandhotel.common.security.servlet;

import static org.assertj.core.api.Assertions.assertThat;

import com.grandhotel.common.authz.AuthzProperties;
import com.grandhotel.common.authz.ConfigPermissionResolver;
import com.grandhotel.common.context.RequestContext;
import com.grandhotel.common.security.AuthenticatedUser;
import com.grandhotel.common.security.JwtProperties;
import com.grandhotel.common.security.JwtService;
import com.grandhotel.common.security.Role;
import java.time.Duration;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.atomic.AtomicBoolean;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.slf4j.MDC;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;

class JwtAuthenticationFilterTest {

  private final JwtService jwt =
      new JwtService(new JwtProperties("test-secret-test-secret-test-secret-123", Duration.ofMinutes(5), "test"));
  private final JwtAuthenticationFilter filter =
      new JwtAuthenticationFilter(
          jwt,
          new ConfigPermissionResolver(
              new AuthzProperties(Map.of("GUEST", Set.of("booking:read:own", "booking:create:own")))));
  private final MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/bookings/1");
  private final AtomicBoolean chainCalled = new AtomicBoolean();

  @AfterEach
  void clear() {
    SecurityContextHolder.clearContext();
    MDC.clear();
  }

  private Authentication run() throws Exception {
    filter.doFilter(request, new MockHttpServletResponse(), (req, res) -> chainCalled.set(true));
    return SecurityContextHolder.getContext().getAuthentication();
  }

  @Test
  void aValidTokenBecomesAUserWithRolesAndResolvedPermissions() throws Exception {
    String token = jwt.issue("dana", Set.of(Role.GUEST), 1L).token();
    request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer " + token);

    Authentication auth = run();

    assertThat(chainCalled).isTrue();
    assertThat(auth.getPrincipal()).isInstanceOf(AuthenticatedUser.class);
    AuthenticatedUser user = (AuthenticatedUser) auth.getPrincipal();
    assertThat(user.username()).isEqualTo("dana");
    assertThat(user.guestId()).isEqualTo(1L);
    assertThat(auth.getAuthorities())
        .extracting(GrantedAuthority::getAuthority)
        .containsExactlyInAnyOrder("ROLE_GUEST", "booking:read:own", "booking:create:own");
    assertThat(MDC.get(RequestContext.MDC_USER)).isEqualTo("dana");
  }

  @Test
  void anInvalidTokenLeavesTheRequestAnonymousButContinues() throws Exception {
    request.addHeader(HttpHeaders.AUTHORIZATION, "Bearer not-a-jwt");

    assertThat(run()).isNull();
    assertThat(chainCalled).isTrue();
    assertThat(MDC.get(RequestContext.MDC_USER)).isNull();
  }

  @Test
  void noBearerHeaderMeansAnonymous() throws Exception {
    request.addHeader(HttpHeaders.AUTHORIZATION, "Basic dXNlcjpwYXNz");

    assertThat(run()).isNull();
    assertThat(chainCalled).isTrue();
  }
}
