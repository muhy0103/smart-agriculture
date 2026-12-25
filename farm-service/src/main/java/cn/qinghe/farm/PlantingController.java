package cn.qinghe.farm;

import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/plantings")
public class PlantingController {
    private final FieldMapper fields;
    private final JdbcTemplate db;

    public PlantingController(FieldMapper fields, JdbcTemplate db) {
        this.fields = fields;
        this.db = db;
    }

    record Entry(@Positive long fieldId, @NotNull @PastOrPresent LocalDate workDate,
                 @NotNull @Pattern(regexp = "播种|移栽|施肥|灌溉|巡检|采收") String stage,
                 @NotBlank @Size(max = 200) String note) {}

    record Log(long id, long fieldId, String fieldName, String crop, LocalDate workDate,
               String stage, String operator, String note) {}

    @GetMapping
    public List<Log> list() {
        return db.query("SELECT * FROM planting ORDER BY work_date DESC, id DESC", (rs, row) ->
            new Log(rs.getLong("id"), rs.getLong("field_id"), rs.getString("field_name"),
                rs.getString("crop"), rs.getDate("work_date").toLocalDate(), rs.getString("stage"),
                rs.getString("operator_name"), rs.getString("note")));
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public void add(@Valid @RequestBody Entry entry, @RequestHeader("X-Actor") String actor) {
        FarmField field = fields.selectById(entry.fieldId());
        if (field == null) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "地块已归档");
        db.update("""
            INSERT INTO planting (field_id, field_name, crop, stage, work_date, operator_name, note)
            VALUES (?,?,?,?,?,?,?)
            """, field.id, field.name, field.crop, entry.stage(), entry.workDate(), actor, entry.note().strip());
    }
}
