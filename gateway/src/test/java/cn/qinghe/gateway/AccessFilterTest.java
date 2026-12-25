package cn.qinghe.gateway;

import org.junit.jupiter.api.Test;
import static org.assertj.core.api.Assertions.assertThat;

class AccessFilterTest {
    @Test
    void onlyAdminCanManageFieldsAndUsers() {
        assertThat(AccessFilter.allowed("VIEWER", "GET", "/api/fields")).isTrue();
        assertThat(AccessFilter.allowed("VIEWER", "POST", "/api/readings")).isFalse();
        assertThat(AccessFilter.allowed("OPERATOR", "PUT", "/api/devices/1/state")).isTrue();
        assertThat(AccessFilter.allowed("OPERATOR", "DELETE", "/api/fields/1")).isFalse();
        assertThat(AccessFilter.allowed("OPERATOR", "GET", "/api/users")).isFalse();
        assertThat(AccessFilter.allowed("ADMIN", "GET", "/api/users")).isTrue();
    }
}
