package cn.qinghe.gateway;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

@FeignClient(name = "qinghe-user")
public interface SessionClient {
    record Actor(String username, String role) {}

    @GetMapping("/api/auth/me")
    Actor verify(@RequestHeader("Authorization") String authorization);
}
