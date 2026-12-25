package cn.qinghe.alert;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class AlertController {
    private final AlertService service;
    private final AlertMapper alerts;

    public AlertController(AlertService service, AlertMapper alerts) {
        this.service = service;
        this.alerts = alerts;
    }

    @PostMapping("/internal/check")
    public void check(@RequestBody AlertService.Sample sample) {
        service.check(sample);
    }

    @GetMapping("/api/alerts")
    public List<Alert> history() {
        return alerts.history();
    }

    record Resolution(@NotBlank @Size(max = 200) String note) {}

    @PatchMapping("/api/alerts/{id}/resolve")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void resolve(@PathVariable long id, @Valid @RequestBody Resolution resolution,
                        @RequestHeader("X-Actor") String actor) {
        if (alerts.resolve(id, System.currentTimeMillis(), resolution.note().strip(), actor) == 0) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "该预警不存在或已处理，请刷新列表");
        }
    }
}
