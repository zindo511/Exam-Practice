-- Thêm sự kiện mất focus: trang làm bài vẫn hiển thị nhưng học sinh dùng ứng dụng khác (database.md mục 6).
ALTER TABLE proctor_event DROP CONSTRAINT ck_proctor_event_type;
ALTER TABLE proctor_event ADD CONSTRAINT ck_proctor_event_type CHECK (type IN (
    'TAB_HIDDEN', 'TAB_VISIBLE', 'FULLSCREEN_EXIT', 'FOCUS_LOST', 'FOCUS_RETURNED',
    'TEACHER_EXTENDED_TIME', 'TEACHER_LOCKED'));
