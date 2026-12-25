package cn.qinghe.device;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

@FeignClient(name = "qinghe-monitor")
public interface DeviceApplicationClient {
    record Adjustment(long fieldId, String kind) {}

    @PostMapping("/internal/adjust")
    String adjust(@RequestBody Adjustment adjustment);
}
