# Image backend (Spring Boot, Java 21). Build từ thư mục gốc của repo:
#   docker build -t exam-practice-backend .
FROM eclipse-temurin:21-jdk
WORKDIR /app

# 1. Thư viện: chép Maven wrapper và pom.xml trước rồi tải thư viện. Lớp này chỉ chạy lại khi pom.xml đổi,
#    nên sửa code không phải tải lại thư viện.
COPY mvnw pom.xml ./
COPY .mvn .mvn
RUN chmod +x mvnw && ./mvnw -B dependency:go-offline

# 2. Code: đổi thường xuyên nên chép sau. Test đã chạy ở CI nên ở đây bỏ qua.
COPY src src
RUN ./mvnw -B package -Dmaven.test.skip=true && cp target/*.jar app.jar

EXPOSE 8080
# DB_URL, DB_USERNAME, DB_PASSWORD, JWT_SECRET… truyền vào khi chạy container (xem .env.example).
CMD ["java", "-jar", "app.jar"]
