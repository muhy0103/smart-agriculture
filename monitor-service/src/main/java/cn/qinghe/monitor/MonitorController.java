package cn.qinghe.monitor;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.Duration;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
public class MonitorController {
    private final FarmClient farm;
    private final MonitoringService monitoring;
    private final ReadingMapper readings;
    private final AlertMapper alerts;

    public MonitorController(FarmClient farm, MonitoringService monitoring, ReadingMapper readings, AlertMapper alerts) {
        this.farm = farm;
        this.monitoring = monitoring;
        this.readings = readings;
        this.alerts = alerts;
    }

    record Report(
        @NotNull @Positive Long fieldId,
        @NotNull @DecimalMin("-40") @DecimalMax("80") Double temperature,
        @NotNull @DecimalMin("0") @DecimalMax("100") Double humidity,
        @NotNull @DecimalMin("0") @DecimalMax("100") Double soil
    ) {}

    record Resolution(@NotBlank @Size(max = 200) String note) {}

    @PostMapping("/readings")
    @ResponseStatus(HttpStatus.CREATED)
    public Reading report(@Valid @RequestBody Report report) {
        var field = farm.find(report.fieldId());
        return monitoring.record(field, report.temperature(), report.humidity(), report.soil(), System.currentTimeMillis());
    }

    @GetMapping("/readings/latest")
    public List<Reading> latest() {
        return readings.latest();
    }

    @GetMapping("/readings")
    public List<Reading> history(@RequestParam long fieldId, @RequestParam(defaultValue = "24") int hours) {
        if (hours < 1 || hours > 168) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "查询时间范围为 1 至 168 小时");
        }
        return readings.history(fieldId, System.currentTimeMillis() - Duration.ofHours(hours).toMillis());
    }

    @GetMapping("/alerts")
    public List<Alert> alerts() {
        return alerts.history();
    }

    @PatchMapping("/alerts/{id}/resolve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resolve(@PathVariable long id, @Valid @RequestBody Resolution resolution) {
        if (alerts.resolve(id, System.currentTimeMillis(), resolution.note().strip()) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "该预警不存在或已处理，请刷新列表");
        }
    }
}
