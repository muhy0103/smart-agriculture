package cn.qinghe.alert;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import java.util.List;
import org.apache.ibatis.annotations.*;

@Mapper
public interface AlertMapper extends BaseMapper<Alert> {
    @Select("SELECT * FROM alert ORDER BY created_at DESC, id DESC")
    List<Alert> history();

    @Select("SELECT COUNT(*) FROM alert WHERE field_id = #{fieldId} AND metric = #{metric} AND resolved_at IS NULL")
    int pending(long fieldId, String metric);

    @Update("UPDATE alert SET resolved_at = #{time}, note = #{note}, resolved_by = #{actor} WHERE id = #{id} AND resolved_at IS NULL")
    int resolve(long id, long time, String note, String actor);
}
