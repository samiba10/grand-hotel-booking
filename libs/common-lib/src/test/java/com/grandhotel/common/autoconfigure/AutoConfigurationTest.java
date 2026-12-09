package com.grandhotel.common.autoconfigure;

import static org.assertj.core.api.Assertions.assertThat;

import com.grandhotel.common.authz.AccessGuard;
import com.grandhotel.common.authz.ConfigPermissionResolver;
import com.grandhotel.common.authz.PermissionResolver;
import com.grandhotel.common.security.JwtService;
import com.grandhotel.common.security.Role;
import io.swagger.v3.oas.models.OpenAPI;
import java.util.Collection;
import java.util.Map;
import java.util.Set;
import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.AutoConfigurations;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.boot.test.context.runner.WebApplicationContextRunner;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.StandardEnvironment;

class AutoConfigurationTest {

  private static final String SECRET = "app.jwt.secret=test-secret-test-secret-test-secret-123";

  private final ApplicationContextRunner core =
      new ApplicationContextRunner().withConfiguration(AutoConfigurations.of(CommonCoreAutoConfiguration.class));

  @Test
  void everyServiceGetsAuthNAndAuthZBuildingBlocks() {
    core.withPropertyValues(SECRET, "app.authz.role-permissions.GUEST[0]=room:read")
        .run(
            ctx -> {
              assertThat(ctx).hasSingleBean(JwtService.class).hasSingleBean(AccessGuard.class);
              assertThat(ctx).getBean(PermissionResolver.class).isInstanceOf(ConfigPermissionResolver.class);
              assertThat(ctx.getBean(PermissionResolver.class).permissionsFor(Set.of(Role.GUEST)))
                  .containsExactly("room:read");
            });
  }

  @Test
  void aServiceCanReplaceThePermissionSource() {
    core.withPropertyValues(SECRET)
        .withBean(PermissionResolver.class, () -> (Collection<Role> roles) -> Set.of("custom"))
        .run(
            ctx -> {
              assertThat(ctx).hasSingleBean(PermissionResolver.class);
              assertThat(ctx.getBean(PermissionResolver.class)).isNotInstanceOf(ConfigPermissionResolver.class);
            });
  }

  @Test
  void startupFailsWithoutAStrongJwtSecret() {
    core.withPropertyValues("app.jwt.secret=too-short").run(ctx -> assertThat(ctx).hasFailed());
  }

  @Test
  void swaggerGetsABearerAuthorizeButtonNamedAfterTheService() {
    new WebApplicationContextRunner()
        .withConfiguration(AutoConfigurations.of(CommonOpenApiAutoConfiguration.class))
        .withPropertyValues("spring.application.name=booking-service")
        .run(
            ctx -> {
              OpenAPI api = ctx.getBean(OpenAPI.class);
              assertThat(api.getInfo().getTitle()).isEqualTo("Grand Hotel - booking-service");
              assertThat(api.getComponents().getSecuritySchemes()).containsKey("bearer");
            });
  }

  @Test
  void sharedDefaultsLoadWithTheLowestPriority() {
    var env = new StandardEnvironment();
    env.getPropertySources().addFirst(new MapPropertySource("service", Map.of("app.jwt.issuer", "overridden")));

    new CommonDefaultsEnvironmentPostProcessor().postProcessEnvironment(env, new SpringApplication());

    assertThat(env.getProperty("app.jwt.issuer")).isEqualTo("overridden");
    assertThat(env.getProperty("app.authz.role-permissions.GUEST[0]")).isEqualTo("room:read");
    assertThat(env.getPropertySources().stream().reduce((a, b) -> b).orElseThrow().getName()).contains("common-defaults");
  }
}
