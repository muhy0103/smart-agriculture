package cn.qinghe.monitor;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;

@Mapper
public interface ReadingMapper extends BaseMapper<Reading> {
    @Select("""
        SELECT * FROM reading
        WHERE id IN (SELECT MAX(id) FROM reading GROUP BY field_id)
        ORDER BY field_id
        """)
    List<Reading> latest();

    @Select("""
        SELECT * FROM reading WHERE field_id = #{fieldId} AND recorded_at >= #{since}
        ORDER BY recorded_at, id
        """)
    List<Reading> history(long fieldId, long since);
}
