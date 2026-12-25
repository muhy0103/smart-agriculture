package cn.qinghe.farm;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(properties = "spring.datasource.url=jdbc:h2:mem:farm;MODE=MySQL")
@AutoConfigureMockMvc
@Transactional
class FieldControllerTest {
    @Autowired MockMvc mvc;
    @org.springframework.test.context.bean.override.mockito.MockitoBean DeviceClient devices;

    @Test
    void cannotArchiveWhenDevicesAreRunning() throws Exception {
        org.mockito.Mockito.when(devices.running(1)).thenReturn(true);
        mvc.perform(delete("/api/fields/1")).andExpect(status().isConflict());
        mvc.perform(get("/api/fields/1")).andExpect(status().isOk());
    }

    String json = """
        {"name":"测试田","crop":"玉米","area":12.5,"minSoil":40,"maxTemp":32}
        """;

    @Test
    void preventsDuplicateNamesAndInvalidThresholds() throws Exception {
        mvc.perform(post("/api/fields").contentType("application/json").content(json))
            .andExpect(status().isCreated()).andExpect(jsonPath("$.id").isNumber());
        mvc.perform(post("/api/fields").contentType("application/json").content(json))
            .andExpect(status().isConflict());
        mvc.perform(post("/api/fields").contentType("application/json").content(json.replace("40", "101")))
            .andExpect(status().isBadRequest());
    }

    @Test
    void archivedFieldsAreNoLongerAddressable() throws Exception {
        mvc.perform(put("/api/fields/1").contentType("application/json").content(json))
            .andExpect(status().isOk()).andExpect(jsonPath("$.name").value("测试田"));
        mvc.perform(delete("/api/fields/1")).andExpect(status().isNoContent());
        mvc.perform(get("/api/fields/1")).andExpect(status().isNotFound());
        mvc.perform(get("/api/fields")).andExpect(jsonPath("$.length()").value(3));
    }
}
