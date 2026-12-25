package cn.qinghe.monitor;

import cn.qinghe.monitor.FarmClient.FieldInfo;
import feign.FeignException;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;
import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.*;

@SpringBootTest(properties = "simulation.enabled=false")
@Transactional
class MonitoringServiceTest {
    @Autowired MonitoringService service;
    @Autowired ReadingMapper readings;
    @MockitoBean AlertClient alerts;
    FieldInfo field = new FieldInfo(1, "试验棚", 30, 35);

    @Test
    void readingPersistsWhenAlertServiceIsUnavailable() {
        doThrow(mock(FeignException.class)).doNothing().when(alerts).check(any());
        Reading reading = service.record(field, 36, 61, 20, 1000);
        assertThat(reading.checkedAlert).isFalse();
        assertThat(readings.pending().get(0).minSoil).isEqualTo(30);
        service.retry();
        assertThat(readings.pending()).isEmpty();
        assertThat(readings.latest()).hasSize(1);
    }

    @Test
    void historyAndLatestUseTheCorrectField() {
        service.record(field, 36, 60, 29, 1000);
        service.record(field, 37, 65, 28, 2000);
        assertThat(readings.history(1, 0)).hasSize(2);
        assertThat(readings.history(1, 1500)).hasSize(1);
        assertThat(readings.latestFor(1).soil).isEqualTo(28);
    }
}
