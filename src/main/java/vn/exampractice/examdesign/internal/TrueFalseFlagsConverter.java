package vn.exampractice.examdesign.internal;

import java.util.List;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Chuyển đáp án đúng của câu đúng sai sang chuỗi JSON và ngược lại, ví dụ {@code [true,false,true,true]}. Dùng cho
 * cột {@code correct_flags_json} (ADR-0034); cột rỗng là {@code null}.
 *
 * <p>Dùng {@link JsonMapper} riêng như {@link QuestionOptionsConverter}.
 */
@Converter
class TrueFalseFlagsConverter implements AttributeConverter<List<Boolean>, String> {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final TypeReference<List<Boolean>> BOOLEAN_LIST = new TypeReference<>() {
    };

    @Override
    public String convertToDatabaseColumn(List<Boolean> flags) {
        return flags == null ? null : JSON.writeValueAsString(flags);
    }

    @Override
    public List<Boolean> convertToEntityAttribute(String json) {
        return json == null ? null : List.copyOf(JSON.readValue(json, BOOLEAN_LIST));
    }
}
