package vn.exampractice.examdesign.internal;

import java.util.List;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Chuyển danh sách vị trí lựa chọn sang chuỗi JSON và ngược lại, ví dụ {@code [0,2]}. Dùng cho cột
 * {@code correct_options_json} của câu trắc nghiệm nhiều đáp án (ADR-0033); cột rỗng là {@code null}.
 *
 * <p>Dùng {@link JsonMapper} riêng như {@link QuestionOptionsConverter}.
 */
@Converter
class OptionIndexesConverter implements AttributeConverter<List<Integer>, String> {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final TypeReference<List<Integer>> INT_LIST = new TypeReference<>() {
    };

    @Override
    public String convertToDatabaseColumn(List<Integer> indexes) {
        return indexes == null ? null : JSON.writeValueAsString(indexes);
    }

    @Override
    public List<Integer> convertToEntityAttribute(String json) {
        return json == null ? null : List.copyOf(JSON.readValue(json, INT_LIST));
    }
}
