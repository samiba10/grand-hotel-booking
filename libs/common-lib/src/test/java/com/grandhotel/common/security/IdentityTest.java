package com.grandhotel.common.security;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.grandhotel.common.authz.AuthzProperties;
import com.grandhotel.common.security.servlet.SecurityProperties;
import java.time.Duration;
import java.util.HashSet;
import java.util.Set;
import org.junit.jupiter.api.Test;

class IdentityTest {

  @Test
  void aGuestOwnsOnlyTheirOwnProfile() {
    var guest = new AuthenticatedUser("dana", Set.of(Role.GUEST), 1L, Set.of("booking:read:own"));

    assertThat(guest.ownsGuest(1L)).isTrue();
    assertThat(guest.ownsGuest(2L)).isFalse();
    assertThat(guest.ownsGuest(null)).isFalse();
    assertThat(guest.hasRole(Role.GUEST)).isTrue();
    assertThat(guest.hasRole(Role.ADMIN)).isFalse();
    assertThat(guest.hasPermission("booking:read:own")).isTrue();
    assertThat(guest.hasPermission("booking:read:any")).isFalse();
  }

  @Test
  void staffOwnNoGuestProfile() {
    var staff = new AuthenticatedUser("sam", Set.of(Role.STAFF), null, Set.of());
    assertThat(staff.ownsGuest(1L)).isFalse();
    assertThat(staff.ownsGuest(null)).isFalse();
  }

  @Test
  void theUserIsImmutable() {
    Set<String> permissions = new HashSet<>(Set.of("room:read"));
    var user = new AuthenticatedUser("dana", Set.of(Role.GUEST), 1L, permissions);
    permissions.add("audit:read");

    assertThat(user.hasPermission("audit:read")).isFalse();
    assertThatThrownBy(() -> user.permissions().add("x")).isInstanceOf(UnsupportedOperationException.class);
  }

  @Test
  void rolesMapToSpringAuthorities() {
    assertThat(Role.ADMIN.authority()).isEqualTo("ROLE_ADMIN");
  }

  @Test
  void jwtPropertiesHaveSafeDefaultsAndRefuseWeakSecrets() {
    var props = new JwtProperties("0123456789abcdef0123456789abcdef", null, null);
    assertThat(props.expiration()).isEqualTo(Duration.ofHours(1));
    assertThat(props.issuer()).isEqualTo("grand-hotel");

    assertThatThrownBy(() -> new JwtProperties(null, null, null)).isInstanceOf(IllegalStateException.class);
    assertThatThrownBy(() -> new JwtProperties("0123456789abcdef0123456789abcde", null, null))
        .isInstanceOf(IllegalStateException.class); // 31 bytes
  }

  @Test
  void missingConfigurationListsAreEmptyNotNull() {
    assertThat(new SecurityProperties(null).publicPaths()).isEmpty();
    assertThat(new AuthzProperties(null).rolePermissions()).isEmpty();
  }

  @Test
  void bearerExtraction() {
    assertThat(JwtService.extractBearer("Bearer abc ")).contains("abc");
    assertThat(JwtService.extractBearer("bearer abc")).isEmpty();
    assertThat(JwtService.extractBearer(null)).isEmpty();
  }
}
