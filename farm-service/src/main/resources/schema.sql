CREATE TABLE IF NOT EXISTS farm_field (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(24) NOT NULL,
    crop VARCHAR(20) NOT NULL,
    area DECIMAL(8,2) NOT NULL,
    min_soil INT NOT NULL,
    max_temp INT NOT NULL,
    archived INT DEFAULT 0 NOT NULL,
    active_name VARCHAR(24) GENERATED ALWAYS AS (CASE WHEN archived = 0 THEN name END) UNIQUE
);

-- 已归档的地块也计入初始化判断，重启时不会把用户删除的数据重新插入。
INSERT INTO farm_field (name, crop, area, min_soil, max_temp)
SELECT * FROM (
    SELECT '1号番茄棚' AS name, '番茄' AS crop, 8.0 AS area, 30 AS min_soil, 35 AS max_temp
    UNION ALL SELECT '2号黄瓜棚', '黄瓜', 9.5, 35, 34
    UNION ALL SELECT '3号草莓棚', '草莓', 10.0, 35, 32
    UNION ALL SELECT '4号叶菜区', '生菜', 9.0, 40, 30
) AS demo WHERE NOT EXISTS (SELECT 1 FROM farm_field);

CREATE TABLE IF NOT EXISTS planting (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    field_id BIGINT NOT NULL,
    field_name VARCHAR(24) NOT NULL,
    crop VARCHAR(20) NOT NULL,
    stage VARCHAR(16) NOT NULL,
    work_date DATE NOT NULL,
    operator_name VARCHAR(32) NOT NULL,
    note VARCHAR(200) NOT NULL
);
