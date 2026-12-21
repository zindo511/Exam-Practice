package vn.exampractice.classroom.internal;

import java.security.SecureRandom;

import org.springframework.stereotype.Component;

/**
 * Sinh mã lớp: {@value Classroom#JOIN_CODE_LENGTH} ký tự ngẫu nhiên, bỏ các ký tự dễ đọc nhầm (0/O, 1/I/L) vì
 * mã lớp hay được chép tay từ bảng. Mã có trùng lớp khác hay không do service kiểm tra.
 */
@Component
class JoinCodeGenerator {

    static final String ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

    private final SecureRandom random = new SecureRandom();

    String next() {
        StringBuilder code = new StringBuilder(Classroom.JOIN_CODE_LENGTH);
        for (int i = 0; i < Classroom.JOIN_CODE_LENGTH; i++) {
            code.append(ALPHABET.charAt(random.nextInt(ALPHABET.length())));
        }
        return code.toString();
    }
}
