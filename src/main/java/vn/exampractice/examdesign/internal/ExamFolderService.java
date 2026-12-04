package vn.exampractice.examdesign.internal;

import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import vn.exampractice.shared.error.BusinessException;

/**
 * Thư mục xếp đề của giáo viên (ADR-0028): xem cây, tạo, đổi tên, chuyển, xóa thư mục rỗng.
 *
 * <p>Mọi thao tác tải cả cây của giáo viên một lần ({@link FolderTree}) để kiểm tra số cấp, vòng
 * lặp và trùng tên cùng cha. Thư mục của người khác báo {@code EXAM_FOLDER_NOT_FOUND}.
 */
@Service
class ExamFolderService {

    private final ExamFolderRepository folderRepository;
    private final ExamRepository examRepository;

    ExamFolderService(ExamFolderRepository folderRepository, ExamRepository examRepository) {
        this.folderRepository = folderRepository;
        this.examRepository = examRepository;
    }

    /** Mọi thư mục của giáo viên, kèm số đề trực tiếp trong từng thư mục. */
    @Transactional(readOnly = true)
    List<ExamFolderResponse> list(Long teacherId) {
        Map<Long, Long> counts = examRepository.countByFolder(teacherId).stream()
                .collect(Collectors.toMap(ExamRepository.FolderCount::getFolderId,
                        ExamRepository.FolderCount::getCount));
        return folderRepository.findByTeacherIdOrderByNameAsc(teacherId).stream()
                .map(folder -> ExamFolderResponse.from(folder, counts.getOrDefault(folder.getId(), 0L)))
                .toList();
    }

    @Transactional(readOnly = true)
    ExamFolderResponse get(Long teacherId, Long folderId) {
        ExamFolder folder = findOwned(teacherId, folderId);
        return ExamFolderResponse.from(folder, examRepository.countByFolderIdAndArchivedAtIsNull(folderId));
    }

    @Transactional
    ExamFolderResponse create(Long teacherId, ExamFolderRequest request) {
        FolderTree tree = new FolderTree(folderRepository.findByTeacherIdOrderByNameAsc(teacherId));
        String name = ExamFolder.normalizeName(request.name());
        Long parentId = request.parentId();
        requireParent(teacherId, parentId);
        if (tree.depthOf(parentId) + 1 > ExamFolder.MAX_DEPTH) {
            throw new BusinessException(ExamDesignErrorCode.EXAM_FOLDER_TOO_DEEP);
        }
        requireFreeName(tree, parentId, name, null);
        ExamFolder folder = folderRepository.save(ExamFolder.create(teacherId, parentId, name, Instant.now()));
        return ExamFolderResponse.from(folder, 0);
    }

    /** Đổi tên và/hoặc chuyển sang thư mục cha khác; cả cây con đi theo. */
    @Transactional
    ExamFolderResponse update(Long teacherId, Long folderId, ExamFolderRequest request) {
        ExamFolder folder = findOwned(teacherId, folderId);
        FolderTree tree = new FolderTree(folderRepository.findByTeacherIdOrderByNameAsc(teacherId));
        String name = ExamFolder.normalizeName(request.name());
        Long parentId = request.parentId();
        if (!Objects.equals(parentId, folder.getParentId())) {
            requireParent(teacherId, parentId);
            if (tree.isSelfOrDescendant(parentId, folderId)) {
                throw new BusinessException(ExamDesignErrorCode.EXAM_FOLDER_INVALID_PARENT);
            }
            if (tree.depthOf(parentId) + tree.heightOf(folderId) > ExamFolder.MAX_DEPTH) {
                throw new BusinessException(ExamDesignErrorCode.EXAM_FOLDER_TOO_DEEP);
            }
        }
        requireFreeName(tree, parentId, name, folderId);
        folder.change(name, parentId, Instant.now());
        return ExamFolderResponse.from(folder, examRepository.countByFolderIdAndArchivedAtIsNull(folderId));
    }

    /**
     * Chỉ xóa thư mục rỗng: không có thư mục con, không có đề chưa lưu trữ. Đề đã lưu trữ trong thư
     * mục được bỏ thư mục trước khi xóa.
     */
    @Transactional
    void delete(Long teacherId, Long folderId) {
        ExamFolder folder = findOwned(teacherId, folderId);
        FolderTree tree = new FolderTree(folderRepository.findByTeacherIdOrderByNameAsc(teacherId));
        if (tree.hasChildren(folderId) || examRepository.countByFolderIdAndArchivedAtIsNull(folderId) > 0) {
            throw new BusinessException(ExamDesignErrorCode.EXAM_FOLDER_NOT_EMPTY);
        }
        examRepository.detachArchivedFromFolder(folderId);
        folderRepository.delete(folder);
    }

    /** Thư mục của giáo viên này; dùng cả khi tạo hoặc chuyển đề. */
    ExamFolder findOwned(Long teacherId, Long folderId) {
        return folderRepository.findByIdAndTeacherId(folderId, teacherId)
                .orElseThrow(() -> new BusinessException(ExamDesignErrorCode.EXAM_FOLDER_NOT_FOUND));
    }

    private void requireParent(Long teacherId, Long parentId) {
        if (parentId != null && !folderRepository.existsByIdAndTeacherId(parentId, teacherId)) {
            throw new BusinessException(ExamDesignErrorCode.EXAM_FOLDER_NOT_FOUND);
        }
    }

    private static void requireFreeName(FolderTree tree, Long parentId, String name, Long exceptId) {
        if (tree.nameTaken(parentId, name, exceptId)) {
            throw new BusinessException(ExamDesignErrorCode.EXAM_FOLDER_NAME_TAKEN);
        }
    }
}
