package vn.exampractice.shared.text;

import java.math.BigDecimal;
import java.text.Normalizer;
import java.util.Collection;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * Quy tắc so đáp án của câu trả lời ngắn (ADR-0025). Dùng chung cho examdesign (bỏ đáp án chấp nhận được bị
 * trùng) và examination (chấm bài), để hai nơi luôn hiểu "giống nhau" theo cùng một cách.
 */
public final class ShortAnswer {

    private static final Pattern SPACES = Pattern.compile("\\s+");
    private static final Pattern TRAILING_PUNCTUATION = Pattern.compile("[.,;!?]+$");
    /** Số thập phân, dấu thập phân là chấm hoặc phẩy: {@code 12}, {@code -0,5}, {@code .5}, {@code 3.}. */
    private static final Pattern NUMBER = Pattern.compile("[+-]?(\\d+([.,]\\d*)?|[.,]\\d+)");

    private ShortAnswer() {
    }

    /**
     * Dạng chuẩn để so: NFC, bỏ khoảng trắng hai đầu và gộp khoảng trắng liên tiếp, bỏ dấu câu ở cuối, chữ
     * thường. Không bỏ dấu tiếng Việt.
     */
    public static String normalize(String text) {
        String nfc = Normalizer.normalize(text, Normalizer.Form.NFC);
        String spaced = SPACES.matcher(nfc.strip()).replaceAll(" ");
        return TRAILING_PUNCTUATION.matcher(spaced).replaceAll("").strip().toLowerCase(Locale.ROOT);
    }

    /** Hai đáp án có được coi là một không: cùng dạng chuẩn, hoặc đều là số và bằng nhau ({@code 0,5} = {@code .50}). */
    public static boolean matches(String answer, String accepted) {
        String a = normalize(answer);
        String b = normalize(accepted);
        if (a.equals(b)) {
            return true;
        }
        Optional<BigDecimal> numberA = number(a);
        Optional<BigDecimal> numberB = number(b);
        return numberA.isPresent() && numberB.isPresent() && numberA.get().compareTo(numberB.get()) == 0;
    }

    /** Khớp một trong các đáp án chấp nhận được không. Đáp án rỗng không bao giờ khớp. */
    public static boolean matchesAny(String answer, Collection<String> accepted) {
        if (answer == null || normalize(answer).isEmpty()) {
            return false;
        }
        return accepted.stream().anyMatch(candidate -> matches(answer, candidate));
    }

    private static Optional<BigDecimal> number(String normalized) {
        if (!NUMBER.matcher(normalized).matches()) {
            return Optional.empty();
        }
        String decimal = normalized.replace(',', '.');
        if (decimal.endsWith(".")) {
            decimal = decimal.substring(0, decimal.length() - 1);
        }
        return Optional.of(new BigDecimal(decimal));
    }
}
