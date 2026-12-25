package cn.qinghe.monitor;

import cn.qinghe.monitor.FarmClient.FieldInfo;
import java.time.*;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClientException;

@Component
@ConditionalOnProperty(name = "simulation.enabled", havingValue = "true")
public class SensorSimulator implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(SensorSimulator.class);
    private final FarmClient farm;
    private final MonitoringService monitoring;
    private final ReadingMapper readings;

    public SensorSimulator(FarmClient farm, MonitoringService monitoring, ReadingMapper readings) {
        this.farm = farm;
        this.monitoring = monitoring;
        this.readings = readings;
    }

    @Override
    public void run(ApplicationArguments args) {
        collect(true);
    }

    @Scheduled(fixedDelayString = "${simulation.interval-ms}", initialDelayString = "${simulation.interval-ms}")
    public void sample() {
        collect(false);
    }

    private void collect(boolean startup) {
        List<FieldInfo> fields;
        try {
            fields = farm.list();
        } catch (RestClientException e) {
            log.warn("地块服务不可用，本轮跳过采样");
            return;
        }
        Map<Long, Long> latest = readings.latest().stream()
            .collect(Collectors.toMap(r -> r.fieldId, r -> r.recordedAt));
        long now = System.currentTimeMillis();
        for (FieldInfo field : fields) {
            Long last = latest.get(field.id());
            if (last == null && field.id() <= 4) {
                seed(field, now);
            } else if (!startup || last == null || now - last >= Duration.ofMinutes(5).toMillis()) {
                // 跨天答辩时仅给四个示例地块补模拟曲线，不覆盖手工上报。
                if (startup && last != null && field.id() <= 4) {
                    fillHistory(field, last, now);
                }
                simulate(field, now);
            }
        }
    }

    private void fillHistory(FieldInfo field, long last, long now) {
        for (int i = 47; i > 0; i--) {
            long at = now - Duration.ofMinutes(i * 30L).toMillis();
            if (at > last) simulate(field, at);
        }
    }

    // 首次启动补齐演示曲线，末次读数用来展示缺水和高温两种情况。
    private void seed(FieldInfo field, long now) {
        fillHistory(field, 0, now);
        switch ((int) field.id()) {
            case 1 -> monitoring.record(field, 27.3, 62, 28, now);
            case 2 -> monitoring.record(field, 24.8, 70, 42, now);
            case 3 -> monitoring.record(field, 36, 58, 45, now - 60000);
            case 4 -> monitoring.record(field, 22.6, 76, 50, now);
        }
    }

    private void simulate(FieldInfo field, long at) {
        var time = Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault());
        double hour = time.getHour() + time.getMinute() / 60.0;
        double heat = Math.cos((hour - 14) * Math.PI / 12);
        double temperature = vary(23 + 5 * heat);
        double humidity = vary(76 - 12 * heat);
        double soil = vary(44 + field.id() % 5 - 4 * heat);
        monitoring.record(field, temperature, humidity, soil, at);
    }

    private double vary(double value) {
        return Math.round((value + ThreadLocalRandom.current().nextDouble(-1, 1)) * 10) / 10.0;
    }
}
