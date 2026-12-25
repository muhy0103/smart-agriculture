package cn.qinghe.monitor;

import cn.qinghe.monitor.FarmClient.FieldInfo;
import feign.FeignException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

@Service
public class MonitoringService {
    private static final Logger log = LoggerFactory.getLogger(MonitoringService.class);
    private final ReadingMapper readings;
    private final AlertClient alerts;

    public MonitoringService(ReadingMapper readings, AlertClient alerts) {
        this.readings = readings;
        this.alerts = alerts;
    }

    public Reading record(FieldInfo field, double temperature, double humidity, double soil, long at) {
        Reading reading = new Reading();
        reading.fieldId = field.id();
        reading.fieldName = field.name();
        reading.maxTemp = field.maxTemp();
        reading.minSoil = field.minSoil();
        reading.temperature = temperature;
        reading.humidity = humidity;
        reading.soil = soil;
        reading.recordedAt = at;
        reading.checkedAlert = false;
        // 先提交读数和当时的阈值，避免下游不可用时丢失采样。
        readings.insert(reading);
        send(reading);
        return reading;
    }

    private boolean send(Reading reading) {
        try {
            alerts.check(reading);
            readings.markChecked(reading.id);
            reading.checkedAlert = true;
            return true;
        } catch (FeignException ex) {
            log.warn("采样 {} 暂未完成预警检查，等待重试", reading.id);
            return false;
        }
    }

    @Scheduled(fixedDelay = 15000, initialDelay = 15000)
    public void retry() {
        for (Reading pending : readings.pending()) {
            if (!send(pending)) break;
        }
    }
}
