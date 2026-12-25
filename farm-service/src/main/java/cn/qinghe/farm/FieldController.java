package cn.qinghe.farm;

import com.baomidou.mybatisplus.core.conditions.query.QueryWrapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import java.math.BigDecimal;
import java.util.List;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/fields")
public class FieldController {
    private final FieldMapper fields;

    private final DeviceClient devices;

    public FieldController(FieldMapper fields, DeviceClient devices) {
        this.devices = devices;
        this.fields = fields;
    }

    record FieldForm(
        @NotBlank @Size(max = 24) String name,
        @NotBlank @Size(max = 20) String crop,
        @NotNull @DecimalMin("0.01") @Digits(integer = 6, fraction = 2) BigDecimal area,
        @NotNull @Min(0) @Max(100) Integer minSoil,
        @NotNull @Min(0) @Max(60) Integer maxTemp
    ) {
        FarmField toField(Long id) {
            FarmField field = new FarmField();
            field.id = id;
            field.name = name.strip();
            field.crop = crop.strip();
            field.area = area;
            field.minSoil = minSoil;
            field.maxTemp = maxTemp;
            return field;
        }
    }

    @GetMapping
    public List<FarmField> list() {
        return fields.selectList(new QueryWrapper<FarmField>().orderByAsc("id"));
    }

    @GetMapping("/{id}")
    public FarmField get(@PathVariable long id) {
        FarmField field = fields.selectById(id);
        if (field == null) throw missing();
        return field;
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public FarmField add(@Valid @RequestBody FieldForm form) {
        FarmField field = form.toField(null);
        fields.insert(field);
        return field;
    }

    @PutMapping("/{id}")
    public FarmField edit(@PathVariable long id, @Valid @RequestBody FieldForm form) {
        FarmField field = form.toField(id);
        if (fields.updateById(field) == 0) throw missing();
        return field;
    }

    @DeleteMapping("/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void archive(@PathVariable long id) {
        try {
            if (devices.running(id)) {
                throw new ResponseStatusException(HttpStatus.CONFLICT, "请先关闭该地块正在运行的设备");
            }
        } catch (feign.FeignException ex) {
            throw new ResponseStatusException(HttpStatus.SERVICE_UNAVAILABLE, "暂时无法确认设备状态");
        }
        if (fields.deleteById(id) == 0) throw missing();
    }

    @ExceptionHandler(DuplicateKeyException.class)
    @ResponseStatus(HttpStatus.CONFLICT)
    public String duplicateName() {
        return "地块名称已存在，请换一个名称";
    }

    private ResponseStatusException missing() {
        return new ResponseStatusException(HttpStatus.NOT_FOUND, "地块不存在或已归档");
    }
}
