package cn.qinghe.user;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Duration;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.RowMapper;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class AccountController implements ApplicationRunner {
    record User(long id, String username, String displayName, String role, boolean enabled) {}
    record Register(@NotNull @Pattern(regexp = "[a-zA-Z0-9_]{3,32}") String username,
                    @NotBlank @Size(max = 24) String displayName,
                    @NotNull @Pattern(regexp = "[!-~]{8,64}") String password) {}
    record Login(@NotBlank String username, @NotNull @Pattern(regexp = "[!-~]{8,64}") String password) {}
    record Session(long userId, long expiresAt) {}
    record LoginResult(String token, User user) {}
    record Access(@NotNull @Pattern(regexp = "VIEWER|OPERATOR") String role, @NotNull Boolean enabled) {}

    private final JdbcTemplate db;
    private final BCryptPasswordEncoder passwords = new BCryptPasswordEncoder();
    private final Map<String, Session> sessions = new ConcurrentHashMap<>();
    private final RowMapper<User> toUser = (rs, n) -> new User(rs.getLong("id"), rs.getString("username"),
        rs.getString("display_name"), rs.getString("role_name"), rs.getBoolean("enabled"));

    @Value("${ADMIN_PASSWORD:}")
    private String adminPassword;

    public AccountController(JdbcTemplate db) {
        this.db = db;
    }

    @Override
    public void run(ApplicationArguments args) {
        if (db.queryForObject("SELECT COUNT(*) FROM farm_user WHERE username='admin'", Integer.class) == 0) {
            if (!adminPassword.matches("[!-~]{8,64}")) {
                throw new IllegalStateException("首次部署需要配置 ADMIN_PASSWORD");
            }
            create("admin", "农场管理员", adminPassword, "ADMIN");
        }
    }

    private void create(String name, String display, String password, String role) {
        try {
            db.update("INSERT INTO farm_user (username,display_name,password_hash,role_name) VALUES (?,?,?,?)",
                name, display.strip(), passwords.encode(password), role);
        } catch (DuplicateKeyException e) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "用户名已被使用");
        }
    }

    @GetMapping("/internal/ready")
    public String ready() {
        return "ready";
    }

    @PostMapping("/api/auth/register")
    @ResponseStatus(HttpStatus.CREATED)
    public void register(@Valid @RequestBody Register input) {
        create(input.username().toLowerCase(Locale.ROOT), input.displayName(), input.password(), "VIEWER");
    }

    @PostMapping("/api/auth/login")
    public LoginResult login(@Valid @RequestBody Login input) {
        String name = input.username().strip().toLowerCase(Locale.ROOT);
        User user = db.query("SELECT * FROM farm_user WHERE username=?", toUser, name)
            .stream().findFirst().orElseThrow(this::unauthorized);
        String hash = db.queryForObject("SELECT password_hash FROM farm_user WHERE id=?", String.class, user.id());
        if (!user.enabled() || !passwords.matches(input.password(), hash)) throw unauthorized();
        long now = System.currentTimeMillis();
        sessions.values().removeIf(s -> s.expiresAt() <= now);
        String token = UUID.randomUUID().toString();
        sessions.put("Bearer " + token, new Session(user.id(), now + Duration.ofHours(8).toMillis()));
        return new LoginResult(token, user);
    }

    @GetMapping("/api/auth/me")
    public User current(@RequestHeader("Authorization") String authorization) {
        Session session = sessions.get(authorization);
        if (session == null || session.expiresAt() <= System.currentTimeMillis()) throw unauthorized();
        return db.query("SELECT * FROM farm_user WHERE id=? AND enabled=TRUE", toUser, session.userId())
            .stream().findFirst().orElseThrow(this::unauthorized);
    }

    @PostMapping("/api/auth/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void logout(@RequestHeader("Authorization") String authorization) {
        sessions.remove(authorization);
    }

    @GetMapping("/api/users")
    public List<User> users(@RequestHeader("Authorization") String authorization) {
        requireAdmin(authorization);
        return db.query("SELECT * FROM farm_user ORDER BY id", toUser);
    }

    @PutMapping("/api/users/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void update(@PathVariable long id, @Valid @RequestBody Access access,
                       @RequestHeader("Authorization") String authorization) {
        requireAdmin(authorization);
        if (db.update("UPDATE farm_user SET role_name=?, enabled=? WHERE id=? AND role_name <> 'ADMIN'",
                      access.role(), access.enabled(), id) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "此账号不可修改");
        }
        if (!access.enabled()) sessions.values().removeIf(s -> s.userId() == id);
    }

    private void requireAdmin(String authorization) {
        if (!"ADMIN".equals(current(authorization).role())) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "需要管理员权限");
        }
    }

    private ResponseStatusException unauthorized() {
        return new ResponseStatusException(HttpStatus.UNAUTHORIZED, "账号或密码错误，或登录已过期");
    }
}
