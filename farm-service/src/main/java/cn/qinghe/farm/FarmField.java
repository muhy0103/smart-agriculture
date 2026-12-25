package cn.qinghe.farm;

import com.baomidou.mybatisplus.annotation.TableLogic;
import com.fasterxml.jackson.annotation.JsonIgnore;
import java.math.BigDecimal;

public class FarmField {
    public Long id;
    public String name;
    public String crop;
    public BigDecimal area;
    public Integer minSoil;
    public Integer maxTemp;

    @TableLogic
    @JsonIgnore
    public Integer archived;
}
