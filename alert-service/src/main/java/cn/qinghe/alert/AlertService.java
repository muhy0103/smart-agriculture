package cn.qinghe.alert;

import org.springframework.dao.DuplicateKeyException;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AlertService {
    public record Sample(long id, long fieldId, String fieldName, double temperature, double soil,
                         int maxTemp, int minSoil, long recordedAt) {}

    private final AlertMapper alerts;
    private final JdbcTemplate db;

    public AlertService(AlertMapper alerts, JdbcTemplate db) {
        this.alerts = alerts;
        this.db = db;
    }

    // 采样编号是幂等键。即使之前的响应丢失，重试也不会重开已处理的预警。
    @Transactional
    public void check(Sample sample) {
        try {
            db.update("INSERT INTO processed_reading (reading_id) VALUES (?)", sample.id());
        } catch (DuplicateKeyException alreadyChecked) {
            return;
        }
        if (sample.soil() < sample.minSoil()) {
            warn(sample, "soil", sample.soil(), sample.minSoil());
        }
        if (sample.temperature() > sample.maxTemp()) {
            warn(sample, "temperature", sample.temperature(), sample.maxTemp());
        }
    }

    private void warn(Sample sample, String metric, double measured, int threshold) {
        if (alerts.pending(sample.fieldId(), metric) > 0) return;
        Alert alert = new Alert();
        alert.fieldId = sample.fieldId();
        alert.fieldName = sample.fieldName();
        alert.metric = metric;
        alert.measured = measured;
        alert.thresholdValue = threshold;
        alert.createdAt = sample.recordedAt();
        try {
            alerts.insert(alert);
        } catch (DuplicateKeyException concurrentReport) {
            // 同一地块、同一指标的待办已由并发请求创建。
        }
    }
}
