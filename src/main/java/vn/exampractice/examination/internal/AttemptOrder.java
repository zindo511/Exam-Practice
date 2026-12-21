package vn.exampractice.examination.internal;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.Random;

import vn.exampractice.shared.storage.FileKey;

/**
 * Thứ tự câu hỏi và lựa chọn hiển thị cho một bài làm, suy ra tất định từ hai seed lưu trên {@link Attempt}.
 *
 * <p>Cấu trúc này cho phép:
 * <ul>
 *   <li>bảng {@code exam_answer} luôn lưu vị trí đáp án gốc trong {@link SessionQuestion}, nên việc chấm điểm,
 *       chấm lại khi giáo viên sửa đáp án (ADR-0027) và màn xem bài của giáo viên không cần quan tâm bài có đảo
 *       hay không;</li>
 *   <li>học sinh tải lại trang, nộp bài hay xem lại kết quả luôn thấy đúng thứ tự câu và lựa chọn như lúc làm;</li>
 *   <li>đảo đáp án chỉ áp dụng cho câu trắc nghiệm ({@link QuestionType#SINGLE_CHOICE},
 *       {@link QuestionType#MULTIPLE_CHOICE}); câu đúng sai giữ nguyên thứ tự 4 ý và câu trả lời ngắn không có lựa
 *       chọn (ADR-0034);</li>
 *   <li>đảo câu chỉ trong từng phần: phần là khối các câu cùng loại đứng liền nhau trong đề, các phần giữ nguyên thứ
 *       tự (ADR-0034).</li>
 * </ul>
 *
 * <p>Dùng {@link Random} chuẩn Java (thuật toán LCG cố định theo đặc tả JDK) để thứ tự sinh ra từ một seed luôn
 * giống nhau giữa các phiên bản JVM.
 */
final class AttemptOrder {

    /** Hằng số tỷ lệ vàng 64-bit (SplitMix64) để tách seed của từng câu theo {@code position}. */
    private static final long GOLDEN_GAMMA = 0x9E3779B97F4A7C15L;

    private final Long questionOrderSeed;
    private final Long optionOrderSeed;

    AttemptOrder(Long questionOrderSeed, Long optionOrderSeed) {
        this.questionOrderSeed = questionOrderSeed;
        this.optionOrderSeed = optionOrderSeed;
    }

    /**
     * Trả về danh sách câu theo thứ tự hiển thị cho học sinh; rỗng seed thì giữ nguyên thứ tự gốc của bản chụp đề.
     *
     * <p>Câu chỉ đổi chỗ với các câu trong cùng phần (khối câu cùng loại liền nhau, ADR-0034). Một {@link Random} tạo
     * từ seed lần lượt đảo từng phần theo thứ tự các phần, nên đề chỉ có một loại câu ra đúng thứ tự như cách đảo
     * trộn cả đề trước đây.
     */
    List<SessionQuestion> orderQuestions(List<SessionQuestion> canonicalQuestions) {
        Objects.requireNonNull(canonicalQuestions, "canonicalQuestions");
        if (questionOrderSeed == null || canonicalQuestions.size() <= 1) {
            return List.copyOf(canonicalQuestions);
        }
        Random random = new Random(questionOrderSeed);
        List<SessionQuestion> ordered = new ArrayList<>(canonicalQuestions.size());
        int start = 0;
        while (start < canonicalQuestions.size()) {
            QuestionType type = canonicalQuestions.get(start).getType();
            int end = start + 1;
            while (end < canonicalQuestions.size() && canonicalQuestions.get(end).getType() == type) {
                end++;
            }
            List<SessionQuestion> part = new ArrayList<>(canonicalQuestions.subList(start, end));
            Collections.shuffle(part, random);
            ordered.addAll(part);
            start = end;
        }
        return List.copyOf(ordered);
    }

    /**
     * Các lựa chọn theo thứ tự hiển thị cho học sinh. Câu trả lời ngắn, câu đúng sai hoặc khi không bật đảo đáp án
     * trả về nguyên danh sách gốc.
     */
    List<String> orderOptions(SessionQuestion question) {
        Objects.requireNonNull(question, "question");
        return orderLikeOptions(question, question.getOptions());
    }

    /**
     * Đường dẫn hình của từng lựa chọn (ADR-0036), cùng thứ tự với {@link #orderOptions}: hình luôn đi theo lựa chọn
     * của nó khi đảo đáp án. Rỗng nếu không lựa chọn nào có hình; phần tử rỗng là lựa chọn không có hình.
     */
    List<String> orderOptionImageUrls(SessionQuestion question) {
        Objects.requireNonNull(question, "question");
        List<String> keys = question.getOptionImageKeys();
        return keys == null ? null : FileKey.urlsOf(orderLikeOptions(question, keys));
    }

    /** Sắp {@code canonical} (dài bằng các lựa chọn, phần tử được rỗng) theo thứ tự hiển thị của lựa chọn. */
    private <T> List<T> orderLikeOptions(SessionQuestion question, List<T> canonical) {
        if (optionOrderSeed == null || !question.shufflesOptions() || canonical.size() <= 1) {
            return canonical;
        }
        int[] order = optionOrder(question);
        List<T> shuffled = new ArrayList<>(order.length);
        for (int canonicalIndex : order) {
            shuffled.add(canonical.get(canonicalIndex));
        }
        return Collections.unmodifiableList(shuffled);
    }

    /**
     * Đổi vị trí lựa chọn học sinh bấm trên màn hình sang vị trí gốc trong {@link SessionQuestion} để lưu và chấm.
     */
    int toCanonicalOption(SessionQuestion question, int displayOption) {
        Objects.requireNonNull(question, "question");
        int size = question.getOptions().size();
        if (displayOption < 0 || displayOption >= size) {
            throw new IllegalArgumentException("displayOption out of range: " + displayOption);
        }
        if (optionOrderSeed == null || !question.shufflesOptions() || size <= 1) {
            return displayOption;
        }
        return optionOrder(question)[displayOption];
    }

    /**
     * Đổi vị trí gốc trong {@link SessionQuestion} (đáp án đã lưu hoặc đáp án đúng) sang vị trí hiển thị cho học sinh.
     */
    Integer toDisplayOption(SessionQuestion question, Integer canonicalOption) {
        Objects.requireNonNull(question, "question");
        if (canonicalOption == null) {
            return null;
        }
        int size = question.getOptions().size();
        if (canonicalOption < 0 || canonicalOption >= size) {
            throw new IllegalArgumentException("canonicalOption out of range: " + canonicalOption);
        }
        if (optionOrderSeed == null || !question.shufflesOptions() || size <= 1) {
            return canonicalOption;
        }
        int[] order = optionOrder(question);
        for (int displayIndex = 0; displayIndex < order.length; displayIndex++) {
            if (order[displayIndex] == canonicalOption) {
                return displayIndex;
            }
        }
        throw new IllegalStateException("Canonical option " + canonicalOption + " missing from permutation");
    }

    /** Như {@link #toCanonicalOption} cho từng vị trí của câu nhiều đáp án (ADR-0033). */
    List<Integer> toCanonicalOptions(SessionQuestion question, List<Integer> displayOptions) {
        return displayOptions.stream().map(option -> toCanonicalOption(question, option)).toList();
    }

    /**
     * Như {@link #toDisplayOption} cho từng vị trí của câu nhiều đáp án, sắp xếp theo vị trí hiển thị; rỗng nếu
     * {@code canonicalOptions} rỗng.
     */
    List<Integer> toDisplayOptions(SessionQuestion question, List<Integer> canonicalOptions) {
        if (canonicalOptions == null) {
            return null;
        }
        return canonicalOptions.stream().map(option -> toDisplayOption(question, option)).sorted().toList();
    }

    /**
     * Ánh xạ {@code order[displayIndex] = canonicalIndex} cho một câu trắc nghiệm.
     *
     * <p>Suy seed theo {@code question.getPosition()} (bất biến và duy nhất trong kỳ thi) để từng câu có phép đảo độc
     * lập và {@code saveAnswer} chỉ cần tính cho đúng một câu đang lưu.
     */
    private int[] optionOrder(SessionQuestion question) {
        int size = question.getOptions().size();
        int[] order = new int[size];
        for (int i = 0; i < size; i++) {
            order[i] = i;
        }
        if (optionOrderSeed == null || !question.shufflesOptions() || size <= 1) {
            return order;
        }
        long seed = mix64(optionOrderSeed ^ (question.getPosition() * GOLDEN_GAMMA));
        Random random = new Random(seed);
        for (int i = size - 1; i > 0; i--) {
            int j = random.nextInt(i + 1);
            int tmp = order[i];
            order[i] = order[j];
            order[j] = tmp;
        }
        return order;
    }

    /** Hàm trộn 64-bit SplitMix64 (MurmurHash3 finalizer) giúp các vị trí câu kề nhau cho seed hoàn toàn khác nhau. */
    private static long mix64(long z) {
        z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9L;
        z = (z ^ (z >>> 27)) * 0x94D049BB133111EBL;
        return z ^ (z >>> 31);
    }
}
