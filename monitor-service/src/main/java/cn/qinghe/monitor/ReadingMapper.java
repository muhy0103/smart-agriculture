package cn.qinghe.monitor;

import com.baomidou.mybatisplus.core.mapper.BaseMapper;
import java.util.List;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Select;
import org.apache.ibatis.annotations.Update;

@Mapper
public interface ReadingMapper extends BaseMapper<Reading> {
    @Select("SELECT * FROM reading WHERE checked_alert = FALSE ORDER BY id LIMIT 50")
    List<Reading> pending();

    @Update("UPDATE reading SET checked_alert = TRUE WHERE id = #{id}")
    void markChecked(long id);

    @Select("SELECT * FROM reading WHERE field_id = #{id} ORDER BY id DESC LIMIT 1")
    Reading latestFor(long id);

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
