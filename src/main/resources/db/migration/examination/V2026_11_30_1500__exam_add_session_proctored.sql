-- Chế độ giám sát của kỳ thi (ADR-0022): TRUE thì giao diện bật toàn màn hình và ghi rời tab, thoát toàn
-- màn hình; FALSE thì không. Giáo viên đổi được bất cứ lúc nào.
-- DEFAULT TRUE để kỳ thi tạo trước migration này giữ cách cũ (luôn giám sát).
ALTER TABLE exam_session
    ADD COLUMN proctored BOOLEAN NOT NULL DEFAULT TRUE;
