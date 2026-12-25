package cn.qinghe.device;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@SpringBootTest
@Transactional
class DeviceControllerTest {
    @Autowired DeviceController devices;
    @MockitoBean FieldClient fields;
    @MockitoBean DeviceApplicationClient monitor;

    @Test
    void pumpWritesOneLogPerStateChange() {
        long id = devices.list().stream().filter(d -> d.fieldId() == 1 && d.kind().equals("PUMP"))
            .findFirst().orElseThrow().id();
        when(monitor.adjust(any())).thenReturn("复测完成");
        devices.change(id, new DeviceController.Switch(true), "operator");
        assertThat(devices.running(1)).isTrue();
        assertThatThrownBy(() -> devices.change(id, new DeviceController.Switch(true), "operator"))
            .isInstanceOf(ResponseStatusException.class);
        devices.change(id, new DeviceController.Switch(false), "operator");
        assertThat(devices.running(1)).isFalse();
        assertThat(devices.logs(1)).hasSize(2);
        verify(monitor, times(1)).adjust(any());
    }

    @Test
    void duplicateDevicesAreRefused() {
        assertThatThrownBy(() -> devices.add(new DeviceController.Add(1, "PUMP")))
            .isInstanceOf(ResponseStatusException.class);
    }
}
