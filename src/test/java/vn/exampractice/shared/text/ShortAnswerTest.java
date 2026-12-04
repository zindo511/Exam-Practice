package vn.exampractice.shared.text;

import java.util.List;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Quy tắc so đáp án trả lời ngắn (ADR-0025). */
class ShortAnswerTest {

    @Test
    void ignores_case_and_extra_spaces() {
        assertThat(ShortAnswer.matches("  hà   NỘI ", "Hà Nội")).isTrue();
    }

    @Test
    void composed_and_decomposed_vietnamese_are_equal() {
        String composed = "Huế";
        String decomposed = "Huế";
        assertThat(composed).isNotEqualTo(decomposed);
        assertThat(ShortAnswer.matches(decomposed, composed)).isTrue();
    }

    @Test
    void keeps_vietnamese_diacritics() {
        assertThat(ShortAnswer.matches("Ha Noi", "Hà Nội")).isFalse();
        assertThat(ShortAnswer.matches("ma", "mã")).isFalse();
    }

    @Test
    void ignores_trailing_punctuation() {
        assertThat(ShortAnswer.matches("Hà Nội.", "Hà Nội")).isTrue();
        assertThat(ShortAnswer.matches("Có!", "có")).isTrue();
    }

    @Test
    void numbers_compare_by_value_with_comma_or_dot() {
        assertThat(ShortAnswer.matches("0,5", "0.5")).isTrue();
        assertThat(ShortAnswer.matches(".5", "0.50")).isTrue();
        assertThat(ShortAnswer.matches("-2,0", "-2")).isTrue();
        assertThat(ShortAnswer.matches("12", "12.")).isTrue();
        assertThat(ShortAnswer.matches("0.5", "0.6")).isFalse();
    }

    @Test
    void fractions_and_text_are_not_numbers() {
        assertThat(ShortAnswer.matches("1/2", "0.5")).isFalse();
        assertThat(ShortAnswer.matches("5 cm", "5")).isFalse();
    }

    @Test
    void blank_answer_never_matches() {
        assertThat(ShortAnswer.matchesAny(null, List.of("a"))).isFalse();
        assertThat(ShortAnswer.matchesAny("   ", List.of("a"))).isFalse();
        assertThat(ShortAnswer.matchesAny("...", List.of("..."))).isFalse();
    }

    @Test
    void matches_any_accepted_answer() {
        assertThat(ShortAnswer.matchesAny("thủ đô hà nội", List.of("Hà Nội", "Thủ đô Hà Nội"))).isTrue();
        assertThat(ShortAnswer.matchesAny("Huế", List.of("Hà Nội", "Thủ đô Hà Nội"))).isFalse();
    }
}
