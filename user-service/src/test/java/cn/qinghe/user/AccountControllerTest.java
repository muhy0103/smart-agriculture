package cn.qinghe.user;

import static org.assertj.core.api.Assertions.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest(properties = "ADMIN_PASSWORD=test-only-pwd")
class AccountControllerTest {
    @Autowired AccountController accounts;

    @Test
    void registrationHasNoWritePermissionAndDisabledSessionCannotBeReused() {
        accounts.register(new AccountController.Register("student", "测试用户", "test-only-123"));
        var user = accounts.login(new AccountController.Login("student", "test-only-123"));
        String token = "Bearer " + user.token();
        assertThat(accounts.current(token).role()).isEqualTo("VIEWER");
        assertThatThrownBy(() -> accounts.users(token)).isInstanceOf(ResponseStatusException.class);
        String admin = "Bearer " + accounts.login(new AccountController.Login("admin", "test-only-pwd")).token();
        accounts.update(user.user().id(), new AccountController.Access("OPERATOR", true), admin);
        assertThat(accounts.current(token).role()).isEqualTo("OPERATOR");
        accounts.update(user.user().id(), new AccountController.Access("OPERATOR", false), admin);
        assertThatThrownBy(() -> accounts.current(token)).isInstanceOf(ResponseStatusException.class);
    }
}
