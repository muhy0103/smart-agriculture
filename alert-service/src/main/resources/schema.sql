CREATE TABLE IF NOT EXISTS alert (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    field_id BIGINT NOT NULL,
    field_name VARCHAR(24) NOT NULL,
    metric VARCHAR(20) NOT NULL,
    measured DOUBLE NOT NULL,
    threshold_value INT NOT NULL,
    created_at BIGINT NOT NULL,
    resolved_at BIGINT,
    note VARCHAR(200),
    resolved_by VARCHAR(32),
    -- 一个地块的同一指标只能有一条待处理记录，已处理的历史不受限。
    open_slot INT GENERATED ALWAYS AS (CASE WHEN resolved_at IS NULL THEN 1 END),
    UNIQUE(field_id, metric, open_slot)
);


CREATE TABLE IF NOT EXISTS processed_reading (
    reading_id BIGINT PRIMARY KEY
);
