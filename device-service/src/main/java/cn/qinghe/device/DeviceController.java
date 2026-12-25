package cn.qinghe.device;

import feign.FeignException;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
public class DeviceController {
    private final JdbcTemplate db;
    private final FieldClient fields;
    private final DeviceApplicationClient monitor;

    public DeviceController(JdbcTemplate db, FieldClient fields, DeviceApplicationClient monitor) {
        this.db = db;
        this.fields = fields;
        this.monitor = monitor;
    }

    record Device(long id, long fieldId, String kind, boolean running) {}
    record Log(long id, long fieldId, String kind, boolean running, String operator, String feedback, long operatedAt) {}
    record Add(@Positive long fieldId, @NotNull @Pattern(regexp = "PUMP|FAN|LIGHT") String kind) {}
    record Switch(@NotNull Boolean running) {}

    @GetMapping("/internal/devices/running")
    public boolean running(@RequestParam long fieldId) {
        return db.queryForObject("SELECT COUNT(*) FROM device WHERE field_id=? AND running=TRUE",
                Integer.class, fieldId) > 0;
    }

    @GetMapping("/api/devices")
    public List<Device> list() {
        return db.query("SELECT * FROM device ORDER BY id", (rs, n) -> new Device(
            rs.getLong("id"), rs.getLong("field_id"), rs.getString("kind"), rs.getBoolean("running")));
    }

    @GetMapping("/api/devices/logs")
    public List<Log> logs(@RequestParam long fieldId) {
        return db.query("SELECT * FROM device_log WHERE field_id=? ORDER BY id DESC LIMIT 100",
            (rs, n) -> new Log(rs.getLong("id"), rs.getLong("field_id"), rs.getString("kind"),
                rs.getBoolean("running"), rs.getString("operator_name"), rs.getString("feedback"),
                rs.getLong("operated_at")), fieldId);
    }

    @PostMapping("/api/devices")
    @ResponseStatus(HttpStatus.CREATED)
    public void add(@RequestBody @Valid Add input) {
        fields.check(input.fieldId());
        try {
            db.update("INSERT INTO device (field_id,kind) VALUES (?,?)", input.fieldId(), input.kind());
        } catch (DuplicateKeyException ex) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "当前地块已有此类设备");
        }
    }

    @PutMapping("/api/devices/{id}/state")
    @Transactional
    public Log change(@PathVariable long id, @Valid @RequestBody Switch input,
                      @RequestHeader("X-Actor") String operator) {
        Device device = db.query("SELECT * FROM device WHERE id=? FOR UPDATE",
            (rs, n) -> new Device(id, rs.getLong("field_id"), rs.getString("kind"), rs.getBoolean("running")), id)
            .stream().findFirst().orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "设备不存在"));
        if (input.running() == device.running()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "设备状态已变化，请刷新");
        }

        String feedback;
        if (input.running()) {
            fields.check(device.fieldId());
            feedback = "LIGHT".equals(device.kind()) ? "已开启补光" :
                monitor.adjust(new DeviceApplicationClient.Adjustment(device.fieldId(), device.kind()));
        } else {
            feedback = switch (device.kind()) {
                case "PUMP" -> "已停止灌溉";
                case "FAN" -> "已停止通风";
                default -> "已停止补光";
            };
        }

        long now = System.currentTimeMillis();
        db.update("UPDATE device SET running=? WHERE id=?", input.running(), id);
        db.update("""
            INSERT INTO device_log(device_id, field_id, kind, running, operator_name, feedback, operated_at)
            VALUES (?,?,?,?,?,?,?)
            """, id, device.fieldId(), device.kind(), input.running(), operator, feedback, now);
        return logs(device.fieldId()).get(0);
    }

    @ExceptionHandler(FeignException.class)
    public void unavailable(FeignException ex) {
        if (ex.status() == 404) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "地块不存在或已归档");
        throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "无法连接地块或监测服务");
    }
}
