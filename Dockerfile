# Image backend (Spring Boot, Java 21). Build từ thư mục gốc của repo:
#   docker build -t exam-practice-backend .
#
# Thứ tự COPY theo mức độ hay thay đổi, để tận dụng cache từng lớp (layer cache):
#   1. Maven wrapper + pom.xml  → tải thư viện. Chỉ chạy lại khi pom.xml đổi.
#   2. src/                     → biên dịch. Chạy lại khi code đổi, nhưng không phải tải lại thư viện.
# Ở image chạy, JAR được tách thành các lớp (thư viện, loader, code) để lần deploy sau chỉ lớp code đổi.

# ---------- Giai đoạn 1: build ----------
FROM eclipse-temurin:21-jdk AS build
WORKDIR /workspace

# 1. Thư viện: chỉ phụ thuộc vào pom.xml và Maven wrapper.
COPY mvnw ./
COPY .mvn .mvn
COPY pom.xml ./
RUN chmod +x mvnw && ./mvnw -B -q dependency:go-offline

# 2. Code: đổi thường xuyên, nên chép sau cùng.
COPY src src
# Test đã chạy ở CI (./mvnw test cần Docker cho Testcontainers), nên ở đây bỏ qua cả biên dịch test.
RUN ./mvnw -B -q package -Dmaven.test.skip=true \
    && cp target/*.jar app.jar \
    && java -Djarmode=tools -jar app.jar extract --layers --launcher --destination extracted

# ---------- Giai đoạn 2: chạy ----------
FROM eclipse-temurin:21-jre
WORKDIR /app

# Chạy bằng user thường, không dùng root.
RUN groupadd --system app && useradd --system --gid app --no-create-home app \
    && mkdir -p /data/uploads && chown app:app /data/uploads

# Chép từ lớp ít đổi nhất tới lớp hay đổi nhất: thư viện, loader của Spring Boot, thư viện SNAPSHOT, code.
COPY --from=build /workspace/extracted/dependencies/ ./
COPY --from=build /workspace/extracted/spring-boot-loader/ ./
COPY --from=build /workspace/extracted/snapshot-dependencies/ ./
COPY --from=build /workspace/extracted/application/ ./

# Ảnh câu hỏi (ADR-0023): gắn volume vào đây để không mất khi thay container.
ENV STORAGE_DIR=/data/uploads
VOLUME ["/data/uploads"]

# Dùng tối đa 75% bộ nhớ của container thay vì tính theo RAM của cả máy.
ENV JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=75"

USER app
EXPOSE 8080
# Các biến DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET… truyền vào khi chạy container (xem .env.example).
ENTRYPOINT ["java", "org.springframework.boot.loader.launch.JarLauncher"]
