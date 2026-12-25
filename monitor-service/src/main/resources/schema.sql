CREATE TABLE IF NOT EXISTS reading (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    field_id BIGINT NOT NULL,
    temperature DOUBLE NOT NULL,
    humidity DOUBLE NOT NULL,
    soil DOUBLE NOT NULL,
    recorded_at BIGINT NOT NULL,
    field_name VARCHAR(24),
    min_soil INT,
    max_temp INT,
    checked_alert BOOLEAN DEFAULT TRUE NOT NULL,
    INDEX idx_reading_time (field_id, recorded_at)
);
