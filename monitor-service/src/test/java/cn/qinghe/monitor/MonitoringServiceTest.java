package cn.qinghe.monitor;

import cn.qinghe.monitor.FarmClient.FieldInfo;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest(properties = {"spring.datasource.url=jdbc:h2:mem:monitor;MODE=MySQL", "simulation.enabled=false"})
@Transactional
class MonitoringServiceTest {
    @Autowired MonitoringService service;
    @Autowired AlertMapper alerts;
    @Autowired ReadingMapper readings;
    FieldInfo field = new FieldInfo(1, "测试棚", 30, 35);

    @Test
    void thresholdsAreExclusive() {
        service.record(field, 35, 60, 30, 1000);
        assertThat(alerts.history()).isEmpty();
        assertThat(readings.latest()).hasSize(1);
    }

    @Test
    void repeatedReportsKeepBothReadingsButOnlyOneOpenAlertPerMetric() {
        service.record(field, 36, 60, 29, 1000);
        service.record(field, 37, 65, 28, 2000);
        assertThat(alerts.history()).extracting(a -> a.metric).containsExactlyInAnyOrder("soil", "temperature");
        assertThat(readings.history(1, 0)).hasSize(2);
        assertThat(readings.history(1, 1500)).hasSize(1);
        assertThat(readings.latest().get(0).soil).isEqualTo(28);
    }

    @Test
    void resolvingOncePermitsANewAlertAndPreservesHistory() {
        service.record(field, 20, 60, 22, 1000);
        long id = alerts.history().get(0).id;
        assertThat(alerts.resolve(id, 1100, "已灌溉")).isOne();
        assertThat(alerts.resolve(id, 1200, "重复处理")).isZero();
        service.record(field, 20, 60, 21, 1300);
        assertThat(alerts.history()).hasSize(2);
        assertThat(alerts.selectById(id).note).isEqualTo("已灌溉");
        assertThat(alerts.pending(1, "soil")).isOne();
    }
}
