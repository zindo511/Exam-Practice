package vn.exampractice.examination.internal;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import jakarta.persistence.AttributeConverter;
import jakarta.persistence.Converter;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Chuyển key ảnh của từng lựa chọn (ADR-0036) sang mảng JSON trong cột {@code option_image_keys_json} và ngược lại.
 * Khác {@link SessionOptionsConverter}: phần tử được là {@code null} (lựa chọn không có hình).
 */
@Converter
class SessionOptionImageKeysConverter implements AttributeConverter<List<String>, String> {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final TypeReference<List<String>> STRING_LIST = new TypeReference<>() {
    };

    @Override
    public String convertToDatabaseColumn(List<String> keys) {
        return keys == null ? null : JSON.writeValueAsString(keys);
    }

    @Override
    public List<String> convertToEntityAttribute(String json) {
        return json == null ? null : Collections.unmodifiableList(new ArrayList<>(JSON.readValue(json, STRING_LIST)));
    }
}
