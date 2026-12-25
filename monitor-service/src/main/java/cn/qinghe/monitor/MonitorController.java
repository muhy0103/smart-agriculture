package cn.qinghe.monitor;

import feign.FeignException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Duration;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class MonitorController {
    private final FarmClient farm;
    private final MonitoringService monitoring;
    private final ReadingMapper readings;

    public MonitorController(FarmClient farm, MonitoringService monitoring, ReadingMapper readings) {
        this.farm = farm;
        this.monitoring = monitoring;
        this.readings = readings;
    }

    record Report(
        @NotNull @Positive Long fieldId,
        @NotNull @DecimalMin("-40") @DecimalMax("80") Double temperature,
        @NotNull @DecimalMin("0") @DecimalMax("100") Double humidity,
        @NotNull @DecimalMin("0") @DecimalMax("100") Double soil
    ) {}


    @PostMapping("/api/readings")
    @ResponseStatus(HttpStatus.CREATED)
    public Reading report(@Valid @RequestBody Report report) {
        var field = farm.find(report.fieldId());
        return monitoring.record(field, report.temperature(), report.humidity(), report.soil(), System.currentTimeMillis());
    }

    @GetMapping("/api/readings/latest")
    public List<Reading> latest() {
        return readings.latest();
    }

    @GetMapping("/api/readings")
    public List<Reading> history(@RequestParam long fieldId, @RequestParam(defaultValue = "24") int hours) {
        if (hours < 1 || hours > 168) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "查询时间范围为 1 至 168 小时");
        }
        return readings.history(fieldId, System.currentTimeMillis() - Duration.ofHours(hours).toMillis());
    }

    // 模拟设备启动后的一次复测。保留不受设备影响的指标。
    record Adjustment(long fieldId, String kind) {}

    @PostMapping("/internal/adjust")
    public String adjust(@RequestBody Adjustment input) {
        var field = farm.find(input.fieldId());
        Reading last = readings.latestFor(field.id());
        double soil = last == null ? 45 : last.soil;
        double temperature = last == null ? 25 : last.temperature;
        String feedback;
        if ("PUMP".equals(input.kind())) {
            double next = Math.min(100, Math.max(field.minSoil() + 8, soil + 12));
            feedback = "土壤湿度 " + soil + "% → " + next + "%";
            soil = next;
        } else if ("FAN".equals(input.kind())) {
            double next = Math.max(-40, Math.min(field.maxTemp() - 2, temperature - 4));
            feedback = "空气温度 " + temperature + "°C → " + next + "°C";
            temperature = next;
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        monitoring.record(field, temperature, last == null ? 70 : last.humidity, soil, System.currentTimeMillis());
        return feedback;
    }

    @ExceptionHandler(FeignException.class)
    public void downstream(FeignException ex) {
        if (ex.status() == 404) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "地块不存在或已归档");
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "地块服务暂时不可用");
    }
}
