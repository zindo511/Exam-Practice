package vn.exampractice.examination.internal;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Chuyển đúng sai của 4 ý sang chuỗi JSON và ngược lại, ví dụ {@code [true,null,false,true]} (ADR-0034). Dùng cho cột
 * {@code correct_flags_json}, {@code original_correct_flags_json} (không có {@code null}) và {@code true_false_json}
 * ({@code null} là ý học sinh chưa trả lời); cột rỗng là {@code null}.
 *
 * <p>Không dùng {@link List#copyOf} vì danh sách được phép chứa {@code null}. Giống converter của examdesign nhưng
 * viết riêng, như {@link SessionOptionsConverter}.
 */
@Converter
class SessionTrueFalseConverter implements AttributeConverter<List<Boolean>, String> {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final TypeReference<List<Boolean>> BOOLEAN_LIST = new TypeReference<>() {
    };

    @Override
    public String convertToDatabaseColumn(List<Boolean> flags) {
        return flags == null ? null : JSON.writeValueAsString(flags);
    }

    @Override
    public List<Boolean> convertToEntityAttribute(String json) {
        return json == null ? null : Collections.unmodifiableList(new ArrayList<>(JSON.readValue(json, BOOLEAN_LIST)));
    }
}
