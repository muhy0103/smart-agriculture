package cn.qinghe.device;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

@FeignClient(name = "qinghe-farm")
public interface FieldClient {
    @GetMapping("/api/fields/{id}")
    void check(@PathVariable("id") long id);
}
