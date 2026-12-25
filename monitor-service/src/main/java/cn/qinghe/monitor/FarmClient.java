package cn.qinghe.monitor;

import java.time.Duration;
import java.util.List;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.*;
import org.springframework.web.server.ResponseStatusException;

@Component
public class FarmClient {
    public record FieldInfo(long id, String name, int minSoil, int maxTemp) {}

    private final RestClient client;

    public FarmClient(@Value("${farm.url}") String url) {
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(Duration.ofSeconds(2));
        factory.setReadTimeout(Duration.ofSeconds(3));
        client = RestClient.builder().baseUrl(url).requestFactory(factory).build();
    }

    // 只通过地块服务的 HTTP 接口获取阈值，监测服务不读地块数据库。
    public FieldInfo find(long id) {
        try {
            return client.get().uri("/api/fields/{id}", id).retrieve().body(FieldInfo.class);
        } catch (HttpClientErrorException.NotFound e) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "地块不存在或已归档");
        } catch (RestClientException e) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "地块服务暂时不可用，请稍后重试");
        }
    }

    public List<FieldInfo> list() {
        return client.get().uri("/api/fields").retrieve()
            .body(new ParameterizedTypeReference<List<FieldInfo>>() {});
    }
}
