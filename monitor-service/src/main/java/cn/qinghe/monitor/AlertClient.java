package cn.qinghe.monitor;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

@FeignClient(name = "qinghe-alert")
public interface AlertClient {
    @PostMapping("/internal/check")
    void check(@RequestBody Reading sample);
}
