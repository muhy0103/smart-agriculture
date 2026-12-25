package cn.qinghe.farm;

import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

@FeignClient(name = "qinghe-device")
public interface DeviceClient {
    @GetMapping("/internal/devices/running")
    boolean running(@RequestParam("fieldId") long fieldId);
}
