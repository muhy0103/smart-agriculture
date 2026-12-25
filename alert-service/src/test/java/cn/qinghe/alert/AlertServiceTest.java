package cn.qinghe.alert;

import cn.qinghe.alert.AlertService.Sample;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.assertThat;

@SpringBootTest
@Transactional
class AlertServiceTest {
    @Autowired AlertService service;
    @Autowired AlertMapper alerts;

    @Test
    void equalityDoesNotTriggerAnAlert() {
        service.check(new Sample(1, 1, "试验棚", 35, 30, 35, 30, 1000));
        assertThat(alerts.history()).isEmpty();
    }

    @Test
    void twoMetricsTwoOpenAlertsEvenWithRepeatedSamples() {
        service.check(new Sample(1, 1, "试验棚", 36, 29, 35, 30, 1000));
        service.check(new Sample(2, 1, "试验棚", 37, 28, 35, 30, 2000));
        assertThat(alerts.history()).extracting(a -> a.metric).containsExactlyInAnyOrder("soil", "temperature");
    }

    @Test
    void retryCannotReopenAResolvedAlertButNewSampleCan() {
        Sample first = new Sample(1, 1, "试验棚", 22, 29, 35, 30, 1000);
        service.check(first);
        long id = alerts.history().get(0).id;
        assertThat(alerts.resolve(id, 1100, "已灌溉", "admin")).isOne();
        assertThat(alerts.resolve(id, 1200, "重复处理", "admin")).isZero();
        service.check(first);
        assertThat(alerts.pending(1, "soil")).isZero();
        service.check(new Sample(2, 1, "试验棚", 22, 28, 35, 30, 1300));
        assertThat(alerts.history()).hasSize(2);
        assertThat(alerts.selectById(id).resolvedBy).isEqualTo("admin");
    }
}
