package cn.qinghe.monitor;

import java.util.List;
import org.springframework.cloud.openfeign.FeignClient;
import org.springframework.web.bind.annotation.*;

@FeignClient(name = "qinghe-farm")
public interface FarmClient {
    record FieldInfo(long id, String name, int minSoil, int maxTemp) {}

    @GetMapping("/api/fields/{id}")
    FieldInfo find(@PathVariable("id") long id);

    @GetMapping("/api/fields")
    List<FieldInfo> list();
}
