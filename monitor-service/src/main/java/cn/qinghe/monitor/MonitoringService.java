package cn.qinghe.monitor;

import cn.qinghe.monitor.FarmClient.FieldInfo;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class MonitoringService {
    private final ReadingMapper readings;
    private final AlertMapper alerts;

    public MonitoringService(ReadingMapper readings, AlertMapper alerts) {
        this.readings = readings;
        this.alerts = alerts;
    }

    // 采样与触发预警在同一个本地事务中完成，等于阈值时不报警。
    @Transactional
    public Reading record(FieldInfo field, double temperature, double humidity, double soil, long at) {
        Reading reading = new Reading();
        reading.fieldId = field.id();
        reading.temperature = temperature;
        reading.humidity = humidity;
        reading.soil = soil;
        reading.recordedAt = at;
        readings.insert(reading);
        if (soil < field.minSoil()) {
            warn(field, "soil", soil, field.minSoil(), at);
        }
        if (temperature > field.maxTemp()) {
            warn(field, "temperature", temperature, field.maxTemp(), at);
        }
        return reading;
    }

    private void warn(FieldInfo field, String metric, double value, int threshold, long at) {
        if (alerts.pending(field.id(), metric) > 0) return;
        Alert alert = new Alert();
        alert.fieldId = field.id();
        alert.fieldName = field.name();
        alert.metric = metric;
        alert.measured = value;
        alert.thresholdValue = threshold;
        alert.createdAt = at;
        try {
            alerts.insert(alert);
        } catch (DuplicateKeyException concurrentReport) {
            // 另一条并发上报已经生成同类预警，仍保留本次采样。
            if (alerts.pending(field.id(), metric) == 0) throw concurrentReport;
        }
    }
}
