package vn.exampractice.proctoring.internal;

import java.util.Arrays;

import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

/** Unit test cho {@link ProctorEventType} (database.md mục 6). */
class ProctorEventTypeTest {

    @Test
    void leaving_tab_fullscreen_and_focus_are_violations() {
        assertThat(Arrays.stream(ProctorEventType.values()).filter(ProctorEventType::isViolation))
                .containsExactlyInAnyOrder(ProctorEventType.TAB_HIDDEN, ProctorEventType.FULLSCREEN_EXIT,
                        ProctorEventType.FOCUS_LOST);
    }
}
