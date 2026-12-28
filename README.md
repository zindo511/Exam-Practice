# Exam-Practice

[![CI](https://github.com/zindo511/Exam-Practice/actions/workflows/ci.yml/badge.svg)](https://github.com/zindo511/Exam-Practice/actions/workflows/ci.yml)
[![Deploy](https://github.com/zindo511/Exam-Practice/actions/workflows/deploy.yml/badge.svg)](https://github.com/zindo511/Exam-Practice/actions/workflows/deploy.yml)
[![Release](https://img.shields.io/github/v/release/zindo511/Exam-Practice)](https://github.com/zindo511/Exam-Practice/releases/latest)

Hệ thống thi và luyện thi trực tuyến: **giáo viên** soạn đề, mở kỳ thi và giám sát học sinh làm bài; **học sinh** tham gia kỳ thi bằng mã và làm bài trong thời gian quy định.

## Mục lục

- [1. Giới thiệu](#1-giới-thiệu)
- [2. Problem & Solution (Vấn đề & Giải pháp)](#2-problem--solution-vấn-đề--giải-pháp)
  - [2.1. Bài toán của giáo viên và học sinh](#21-bài-toán-của-giáo-viên-và-học-sinh)
  - [2.2. Tình huống phát sinh khi đang thi](#22-tình-huống-phát-sinh-khi-đang-thi)
  - [2.3. Vấn đề kỹ thuật](#23-vấn-đề-kỹ-thuật)
- [3. Core Features (Tính năng cốt lõi)](#3-core-features-tính-năng-cốt-lõi)
  - [3.1. Tài khoản (`identity`)](#31-tài-khoản-identity)
  - [3.2. Giáo viên soạn đề (`examdesign`)](#32-giáo-viên-soạn-đề-examdesign)
  - [3.3. Tổ chức kỳ thi (`examination`)](#33-tổ-chức-kỳ-thi-examination)
  - [3.4. Giám sát kỳ thi (`proctoring`)](#34-giám-sát-kỳ-thi-proctoring)
  - [3.5. Lớp học (`classroom`)](#35-lớp-học-classroom)
  - [3.6. Thông báo (`notification`)](#36-thông-báo-notification)
  - [3.7. Ngoài phạm vi MVP](#37-ngoài-phạm-vi-mvp)
- [4. System Architecture (Kiến trúc hệ thống)](#4-system-architecture-kiến-trúc-hệ-thống)
  - [4.1. Tổng quan](#41-tổng-quan)
  - [4.2. Module và hướng phụ thuộc](#42-module-và-hướng-phụ-thuộc)
  - [4.3. Cấu trúc bên trong một module](#43-cấu-trúc-bên-trong-một-module)
  - [4.4. Luồng chính của một kỳ thi](#44-luồng-chính-của-một-kỳ-thi)
  - [4.5. Ràng buộc kiến trúc](#45-ràng-buộc-kiến-trúc)
  - [4.6. Trạng thái và dữ liệu](#46-trạng-thái-và-dữ-liệu)
- [5. Chạy dự án](#5-chạy-dự-án)
- [6. API Documentation (Tài liệu API & Chuẩn giao tiếp)](#6-api-documentation-tài-liệu-api--chuẩn-giao-tiếp)
  - [6.1. Tra cứu tài liệu tự động](#61-tra-cứu-tài-liệu-tự-động)
  - [6.2. Quy ước chung](#62-quy-ước-chung)
  - [6.3. Xác thực](#63-xác-thực)
  - [6.4. HTTP method và status code khi thành công](#64-http-method-và-status-code-khi-thành-công)
  - [6.5. Response thành công](#65-response-thành-công)
    - [6.5.1. Phân trang](#651-phân-trang)
  - [6.6. Response lỗi: ProblemDetail (RFC 9457)](#66-response-lỗi-problemdetail-rfc-9457)
  - [6.7. Mã lỗi](#67-mã-lỗi)
  - [6.8. Quy tắc cho backend](#68-quy-tắc-cho-backend)
  - [6.9. Checklist khi thêm endpoint mới](#69-checklist-khi-thêm-endpoint-mới)
- [7. Development / Contribution (Quy chuẩn phát triển & Đóng góp)](#7-development--contribution-quy-chuẩn-phát-triển--đóng-góp)
  - [7.1. Chuẩn bị môi trường](#71-chuẩn-bị-môi-trường)
  - [7.2. Quy trình làm việc](#72-quy-trình-làm-việc)
  - [7.3. Quy ước commit](#73-quy-ước-commit)
  - [7.4. Kiểm thử](#74-kiểm-thử)
  - [7.5. Thêm tính năng vào một module](#75-thêm-tính-năng-vào-một-module)
  - [7.6. Quy ước viết code](#76-quy-ước-viết-code)
  - [7.7. Review](#77-review)

## 1. Giới thiệu

- **Công nghệ:** Java 21, Spring Boot 4, Spring Data JPA, Spring Security (JWT), Flyway, PostgreSQL; test bằng JUnit 5, ArchUnit, Testcontainers
- **Giao diện:** React, TypeScript, Vite, Ant Design, KaTeX (công thức toán), trong thư mục `frontend/` ([ADR-0020](docs/adr/0020-giao-dien-react-chia-theo-cum.md), [ADR-0021](docs/adr/0021-cong-thuc-toan-latex-katex.md))
- **Kiến trúc:** modular monolith, gồm 6 module là các package con của `vn.exampractice`

| Module | Trách nhiệm |
|---|---|
| `identity` | Tài khoản, vai trò (STUDENT, TEACHER), đăng nhập |
| `examdesign` | Soạn câu hỏi, ghép đề |
| `classroom` | Lớp học, vào lớp bằng mã, thành viên lớp |
| `examination` | Kỳ thi, tham gia bằng mã, lượt làm bài, tự chấm |
| `proctoring` | Giám sát: sự kiện bất thường, bảng theo dõi |
| `notification` | Thông báo cho học sinh và giáo viên |

Ranh giới giữa các module được kiểm tra tự động bởi `ModuleBoundaryTest` (ArchUnit).

Lý do của các quyết định kỹ thuật (bối cảnh, phương án đã cân nhắc, hệ quả) được ghi trong **[docs/adr](docs/adr/README.md)**.

## 2. Problem & Solution (Vấn đề & Giải pháp)

### 2.1. Bài toán của giáo viên và học sinh

| Vấn đề | Giải pháp |
|---|---|
| Thi giấy tốn công in đề, thu bài, chấm và tổng hợp điểm | Thi trực tuyến, **tự chấm** trắc nghiệm ngay khi nộp |
| Cùng một đề phải tổ chức lại cho nhiều lớp, nhiều đợt | Đề soạn một lần, **dùng lại** cho nhiều kỳ thi |
| Giáo viên không biết học sinh đang làm gì khi thi trực tuyến | **Màn hình giám sát**: trạng thái, tiến độ, thời gian còn lại của từng học sinh |
| Học sinh rời trang để tra cứu khi đang thi | **Ghi nhận sự kiện bất thường** (rời tab, thoát toàn màn hình) để giáo viên xử lý |
| Tổ chức thi nhanh mà chưa có sẵn danh sách lớp | Tham gia bằng **mã kỳ thi**, học sinh chỉ cần đăng nhập và nhập mã |

### 2.2. Tình huống phát sinh khi đang thi

| Vấn đề | Giải pháp |
|---|---|
| Giáo viên sửa đề trong lúc kỳ thi đang diễn ra | Chụp **snapshot đề** khi mở kỳ thi; sửa đề gốc chỉ áp dụng cho các kỳ thi sau |
| Học sinh mất kết nối hoặc tải lại trang | Đáp án **tự động lưu** lên server; quay lại thì làm tiếp từ chỗ cũ |
| Mất kết nối chưa chắc là gian lận | Hệ thống phát hiện mất kết nối qua heartbeat nhưng **không tự động xử lý** và không tính vi phạm ([ADR-0012](docs/adr/0012-mat-ket-noi-khong-tu-dong-xu-ly.md), [ADR-0031](docs/adr/0031-heartbeat-phat-hien-mat-ket-noi.md)); giáo viên quyết định cộng giờ hay khóa bài |
| Học sinh chỉnh đồng hồ máy để kéo dài thời gian | Thời gian tính theo **giờ server**; hết giờ thì tự nộp |
| Hết giờ nhưng học sinh không bấm nộp (đóng trình duyệt, mất mạng) | **Job trên server tự chốt bài** khoảng mỗi 30 giây và chấm điểm từ đáp án đã lưu; không phụ thuộc vào trình duyệt |
| Đáp án đúng bị lộ qua API khi đang làm bài | Dữ liệu gửi xuống trình duyệt **không chứa đáp án đúng**; chỉ server chấm |
| Học sinh sửa đáp án sau khi đã nộp | Bài làm có **vòng đời trạng thái**; luật nằm trong entity nên không có đường tắt |
| Người ngoài vào thi, mã kỳ thi bị lộ | Bắt buộc đăng nhập; giáo viên **khóa tham gia** khi lớp đã vào đủ ([ADR-0010](docs/adr/0010-tham-gia-bang-ma-ky-thi.md)); giới hạn số lần nhập sai |
| Phát hiện đề sai đáp án khi đang thi | Giáo viên **sửa đáp án** hoặc **hủy câu** (tính đúng cho mọi bài) trên bản đề của kỳ thi; bài đã nộp được chấm lại ngay, bài đang làm tự chấm theo đáp án mới lúc nộp ([ADR-0027](docs/adr/0027-sua-dap-an-va-huy-cau-trong-ky-thi.md)) |

### 2.3. Vấn đề kỹ thuật

| Vấn đề | Giải pháp |
|---|---|
| Code các phần dính chặt vào nhau, sửa một chỗ hỏng chỗ khác | **Modular monolith**: 6 module chỉ giao tiếp qua phần công khai (Api và event); ranh giới kiểm tra tự động bằng ArchUnit |
| Quan hệ JPA (`@ManyToOne`, `@OneToMany`) chạy query ngầm khi truy cập, dễ sinh lỗi **N+1 query** và buộc chặt các entity với nhau | **Flat ID Linking**: giữa các module và giữa các thực thể chính chỉ lưu ID; service gom ID rồi lấy dữ liệu liên quan **bằng một query** (`IN (...)`) và ghép trong bộ nhớ. Quan hệ JPA chỉ dùng cho thực thể con bên trong một thực thể chính (`Attempt` → `Answer`) |
| Dữ liệu giám sát sao chép từ module khác có thể bị lệch so với thực tế | `proctoring` chỉ lưu dữ liệu riêng của nó (nhật ký sự kiện bất thường); trạng thái bài làm **hỏi `ExaminationApi`** mỗi lần giáo viên xem, nên không bao giờ lệch |
| Schema database lệch giữa các môi trường | **Flyway** quản lý migration; Hibernate chỉ kiểm tra (`validate`) |
| Mỗi API trả lỗi một kiểu, frontend khó xử lý | Mọi lỗi theo chuẩn **ProblemDetail** (RFC 9457) kèm `code` cố định |
| Lombok và MapStruct sinh code ẩn lúc biên dịch: khó lần theo luồng dữ liệu, `@Data`/`@Setter` tạo setter public phá vỡ luật của entity | **Không dùng Lombok và MapStruct.** DTO dùng `record`; entity tự viết constructor và chỉ các getter cần thiết, **không có setter**; chuyển entity sang DTO bằng hàm viết tay (`QuestionDto.from(question)`) |

Lý do chi tiết và các phương án đã cân nhắc: xem [các ADR](docs/adr/README.md).

## 3. Core Features (Tính năng cốt lõi)

Phạm vi bản MVP. Luồng chính:

```
Giáo viên soạn đề ─▶ mở kỳ thi (sinh mã) ─▶ học sinh nhập mã, làm bài ─▶ nộp bài, tự chấm
                                                     │
                                         giáo viên giám sát và can thiệp
```

**Sơ đồ use case tổng quan**

![Sơ đồ use case tổng quan: Học sinh, Giáo viên và Quản trị viên kế thừa Người dùng; mỗi actor nối với các chức năng của mình](docs/images/use-case-tong-quan.png)

- **Người dùng** là actor trừu tượng, gom các chức năng chung: đăng nhập, quên mật khẩu, quản lý thông tin cá nhân (họ tên, mật khẩu, email)
- **Học sinh** và **Giáo viên** tự đăng ký; giáo viên chờ quản trị viên duyệt. Quản trị viên đầu tiên được tạo lúc khởi động, không đăng ký
- Tự mở, tự đóng kỳ thi, tự nộp và tự chấm khi hết giờ là việc của hệ thống, không phải use case của actor nào
- Nguồn sơ đồ: [`docs/images/use-case-tong-quan.puml`](docs/images/use-case-tong-quan.puml) (PlantUML); sửa xong render lại PNG

Mô tả các use case:

| Actor | Use case | Mô tả |
|---|---|---|
| Người dùng | Đăng nhập | Đăng nhập bằng tên đăng nhập và mật khẩu; đăng xuất thu hồi phiên. Giáo viên chưa được duyệt hoặc tài khoản bị khóa thì không đăng nhập được |
| Người dùng | Quên mật khẩu | Nhập email đã liên kết, nhập mã OTP gửi tới email, rồi đặt mật khẩu mới; không cần đăng nhập |
| Người dùng | Quản lý thông tin cá nhân | Cập nhật họ tên, đổi mật khẩu (nhập mật khẩu hiện tại), liên kết hoặc đổi email bằng mã OTP |
| Học sinh, Giáo viên | Đăng ký | Tạo tài khoản và chọn vai trò học sinh hoặc giáo viên; tài khoản giáo viên chờ quản trị viên duyệt |
| Học sinh | Tham gia kỳ thi | Nhập mã 6 ký tự hoặc mở link tham gia, vào phòng chờ và bắt đầu khi kỳ thi mở |
| Học sinh | Làm bài thi | Trả lời câu hỏi (tự động lưu), theo dõi đồng hồ đếm ngược, nộp bài; làm lại nếu kỳ thi cho phép nhiều lần |
| Học sinh | Xem kết quả bài làm | Xem điểm, đáp án và lời giải tùy theo cài đặt của kỳ thi |
| Học sinh | Xem kỳ thi của tôi | Xem các kỳ thi sắp tới, bài đang làm dở và lịch sử điểm |
| Giáo viên | Xem tổng quan | Trang đầu sau khi đăng nhập: kỳ thi đang mở, việc cần xử lý (học sinh chờ duyệt vào lớp, kỳ thi có đề không còn dùng được), kỳ thi sắp tới và vừa kết thúc |
| Giáo viên | Quản lý câu hỏi | Thêm, sửa, xóa, tìm câu hỏi trắc nghiệm (một hoặc nhiều đáp án), đúng sai hoặc trả lời ngắn, kèm hình, công thức LaTeX và lời giải |
| Giáo viên | Nhập câu hỏi hàng loạt | Dán text theo định dạng quy ước để tạo nhiều câu cùng lúc; câu trùng được đánh dấu và bỏ qua |
| Giáo viên | Quản lý đề thi | Ghép câu hỏi thành đề, sắp thứ tự, đặt thời lượng; xếp đề vào thư mục |
| Giáo viên | Quản lý kỳ thi | Tạo kỳ thi từ một đề với giờ mở, giờ đóng, thang điểm, số lần làm bài, đảo câu, chế độ giám sát; gửi mã và link tham gia; mở sớm, khóa không cho vào thêm |
| Giáo viên | Sửa đáp án, hủy câu trong kỳ thi | Sửa đáp án nhầm hoặc hủy câu sai đề trong kỳ thi đã mở, các bài đã nộp được chấm lại; thêm, sửa lời giải |
| Giáo viên | Xem kết quả kỳ thi | Xem điểm và bài làm của từng học sinh, kể cả bài đang làm; đổi cài đặt học sinh được xem gì ở tab **Cài đặt** |
| Giáo viên | Giám sát kỳ thi | Theo dõi trạng thái, tiến độ, kết nối và sự kiện bất thường của học sinh; cộng thêm giờ hoặc khóa bài |
| Quản trị viên | Quản lý người dùng | Xem, tìm, lọc người dùng; khóa, mở khóa; đặt lại mật khẩu |
| Quản trị viên | Duyệt giáo viên | Duyệt hoặc từ chối tài khoản giáo viên mới đăng ký |
| Quản trị viên | Xem đề và kỳ thi của mọi giáo viên | Xem đề và kỳ thi của mọi giáo viên ở chế độ chỉ đọc |
| Quản trị viên | Xem thống kê tổng quan | Xem số liệu tổng quan của hệ thống |

Sơ đồ use case chi tiết (làm bài, quản lý và giám sát kỳ thi, quản lý câu hỏi, đề thi, người dùng): xem [`docs/use-case.md`](docs/use-case.md).

### 3.1. Tài khoản (`identity`)

- Đăng ký, đăng nhập bằng JWT: access token sống 15 phút, refresh token sống 24 giờ trong cookie httpOnly, giao diện tự làm mới; đăng xuất thu hồi refresh token ([ADR-0029](docs/adr/0029-refresh-token-trong-cookie.md))
- Ba vai trò: **STUDENT** (học sinh), **TEACHER** (giáo viên) và **ADMIN** (quản trị viên) ([ADR-0030](docs/adr/0030-vai-tro-quan-tri-admin.md))
- Người đăng ký chọn học sinh hoặc giáo viên. Giáo viên phải chờ admin duyệt mới đăng nhập được
- Admin đầu tiên tạo lúc khởi động từ `ADMIN_USERNAME`, `ADMIN_PASSWORD` khi database chưa có admin nào
- Mọi người dùng tự **cập nhật họ tên** và tự **đổi mật khẩu** (nhập mật khẩu hiện tại; đổi mật khẩu sẽ đăng xuất các thiết bị khác)
- Mọi người dùng **liên kết email** (hoặc đổi sang email khác) bằng mật khẩu hiện tại và mã OTP 6 số gửi tới email đó; không có hủy liên kết ([ADR-0032](docs/adr/0032-lien-ket-email-va-quen-mat-khau-bang-otp.md))
- **Quên mật khẩu** 3 bước, không cần đăng nhập: nhập email đã liên kết → nhập mã OTP → đặt mật khẩu mới trong 5 phút; xong thì mọi thiết bị bị đăng xuất. Không tiết lộ email nào đã đăng ký. Mã sống 10 phút, gửi lại sau 60 giây, tối đa 5 lần/giờ, sai 5 lần phải xin mã mới
- Admin xem, tìm, lọc người dùng; duyệt hoặc từ chối giáo viên; khóa, mở khóa; đặt lại mật khẩu (không đổi vai trò)
- Admin xem đề và kỳ thi của mọi giáo viên (chỉ đọc, không sửa, không mở hay đóng kỳ thi), kèm số liệu tổng quan

### 3.2. Giáo viên soạn đề (`examdesign`)

- Tạo, sửa, xóa câu hỏi bốn loại: **trắc nghiệm** (2–6 lựa chọn, một đáp án đúng), **trắc nghiệm nhiều đáp án** (2–6 lựa chọn, một hoặc nhiều đáp án đúng; học sinh chọn đúng hết mới có điểm, [ADR-0033](docs/adr/0033-trac-nghiem-nhieu-dap-an.md)), **trắc nghiệm đúng sai** như đề thi tốt nghiệp THPT (đoạn dẫn và đúng 4 ý, học sinh chọn Đúng hoặc Sai cho từng ý; chấm từng phần: đúng 1, 2, 3, 4 ý được 0,1; 0,25; 0,5; 1 lần điểm câu; ý bỏ trống tính sai; 4 ý không bị đảo, [ADR-0034](docs/adr/0034-cau-dung-sai-va-trong-so-cau.md)) và **trả lời ngắn** (học sinh gõ đáp án; giáo viên liệt kê 1–10 đáp án chấp nhận được; chấm không phân biệt hoa thường, khoảng trắng thừa, dấu câu ở cuối, số viết `0,5` hay `0.5`; vẫn phân biệt dấu tiếng Việt) ([ADR-0025](docs/adr/0025-cau-hoi-tra-loi-ngan.md))
- Gắn **một hình** cho mỗi câu hỏi bằng cách chọn file hoặc **dán ảnh** (Ctrl+V); PNG, JPEG, WebP, SVG, tối đa 2 MB; hình TikZ thì biên dịch ra SVG rồi tải lên ([ADR-0023](docs/adr/0023-anh-cau-hoi-luu-tren-o-dia.md))
- Viết **công thức toán** bằng LaTeX trong nội dung câu hỏi, lựa chọn và **lời giải / giải thích đáp án** (không bắt buộc, tối đa 4.000 ký tự): `$...$` trong dòng, `$$...$$` đứng riêng một dòng; form soạn câu có xem trước ([ADR-0021](docs/adr/0021-cong-thuc-toan-latex-katex.md))
- Tìm kiếm và phân trang ngân hàng câu hỏi của mình
- **Phân loại câu hỏi** theo cây **môn › chuyên đề** (2 tầng, mỗi giáo viên một cây) và **mức độ** Biết / Hiểu / Vận dụng; lọc theo môn, chuyên đề, mức độ hoặc "chưa phân loại"; chọn nhiều câu để phân loại một lần ([ADR-0035](docs/adr/0035-phan-loai-cau-hoi-va-boc-cau-tu-dong.md))
- **Nhập nhiều câu** bằng cách dán text theo định dạng quy ước (khối không có dòng `A.`, `B.` là câu trả lời ngắn, nhiều đáp án cách nhau bằng `|`; `Đáp án: A, C` là câu nhiều đáp án; tùy chọn thêm `Lời giải:` / `Giải thích:` và `Mức độ: Biết` / `Hiểu` / `Vận dụng` sau dòng đáp án); câu đã có trong ngân hàng hoặc lặp lại trong đoạn dán (cùng nội dung và cùng các lựa chọn, backend so) được **đánh dấu trùng** và mặc định bỏ qua (nhập từ màn soạn đề thì dùng câu có sẵn)
- Ghép câu hỏi thành **đề thi**: chọn câu, sắp thứ tự, đặt thời lượng làm bài (1–300 phút); tối đa 100 câu một đề
- **Bốc câu theo ma trận** khi soạn đề: mỗi dòng gồm chuyên đề, mức độ, loại câu và số câu; hệ thống bốc ngẫu nhiên câu chưa có trong đề rồi thêm vào danh sách đang soạn để giáo viên xem, đổi tay trước khi lưu; thiếu câu ở dòng nào thì báo rõ và không bốc gì ([ADR-0035](docs/adr/0035-phan-loai-cau-hoi-va-boc-cau-tu-dong.md))
- Xếp đề vào **thư mục** lồng nhau (khối › lớp › học kỳ, tối đa 5 cấp); mỗi đề thuộc một thư mục, tìm đề trong mọi thư mục ([ADR-0028](docs/adr/0028-thu-muc-de-thi.md))
- Mỗi câu trong đề có **trọng số** (số nguyên 1–100, mặc định 1); điểm bài quy về thang điểm giáo viên chọn khi tạo kỳ thi: tổng (trọng số × tỉ lệ đạt) × thang điểm / tổng trọng số, làm tròn 2 chữ số. Ví dụ đề Toán THPT đặt trọng số 1/4/2 cho phần trắc nghiệm / đúng sai / trả lời ngắn thì mỗi câu được 0,25 / 1 / 0,5 điểm trên thang 10. Mọi câu trọng số 1 thì điểm bằng số câu đúng / tổng số câu × thang điểm ([ADR-0016](docs/adr/0016-moi-cau-mot-diem-quy-ve-thang-10.md), [ADR-0034](docs/adr/0034-cau-dung-sai-va-trong-so-cau.md))
- Một đề có thể dùng lại cho nhiều kỳ thi

### 3.3. Tổ chức kỳ thi (`examination`)

Các dòng xếp theo thứ tự diễn ra của một kỳ thi:

| Giáo viên | Học sinh |
|---|---|
| Tạo **kỳ thi** từ một đề, với giờ mở và giờ đóng, **thang điểm** (1–100, mặc định 10), **học sinh được xem gì** sau khi thi, **số lần làm bài** (một lần, nhập số lần hoặc không giới hạn, để luyện tập; [ADR-0026](docs/adr/0026-cho-lam-bai-nhieu-lan.md)), **đảo câu hỏi / đảo đáp án trắc nghiệm** (mỗi lượt làm bài có thứ tự riêng; câu chỉ đổi chỗ trong phần gồm các câu cùng loại liền nhau, [ADR-0034](docs/adr/0034-cau-dung-sai-va-trong-so-cau.md); đổi được sau, áp dụng cho lượt mới) và **có giám sát hay không** (đổi được bất cứ lúc nào, [ADR-0022](docs/adr/0022-che-do-giam-sat-cua-ky-thi.md)); hệ thống sinh **mã tham gia** (6 ký tự) và **link tham gia** (`/join/<mã>`) để gửi cho học sinh | Nhập mã hoặc mở link để **tham gia** kỳ thi và vào phòng chờ (chưa đăng nhập thì đăng nhập xong tự quay lại link); phòng chờ **tự hiện nút bắt đầu ngay khi kỳ thi mở**, nhận tin qua SSE, không hỏi lặp lại ([ADR-0024](docs/adr/0024-sse-cho-phong-cho.md)) |
| Kỳ thi **tự mở khi tới giờ mở** (giáo viên được mở sớm) và **tự đóng khi tới giờ đóng**; lúc mở hệ thống **chụp snapshot đề**, nên sửa đề gốc sau đó không ảnh hưởng bài đang thi. Kỳ thi đã lên lịch mà đề bị lưu trữ hoặc bị bỏ hết câu thì được **đánh dấu** để giáo viên sửa đề hoặc tạo lại trước giờ thi; tới giờ mở mà đề vẫn không dùng được thì kỳ thi **tự hủy** | **Bắt đầu làm bài** khi kỳ thi đã mở; mặc định một lượt, kỳ thi cho làm nhiều lần thì **làm lại** khi lần trước đã xong và kỳ thi còn mở, điểm tính là **lần cao nhất** và xem được từng lần |
| Khóa không cho vào thêm khi lớp đã vào đủ | Đáp án được **tự động lưu** sau mỗi lần chọn, hoặc khi ngừng gõ với câu trả lời ngắn |
| | Đồng hồ đếm ngược theo **giờ server**: hạn chót = lúc bắt đầu + thời lượng, không vượt giờ đóng kỳ thi |
| | **Nộp bài**, hoặc hệ thống **tự nộp khi hết giờ** |
| Xem kết quả và điểm của từng học sinh (làm nhiều lần thì mỗi học sinh một dòng với điểm cao nhất, mở ra xem **từng lần**), kể cả **bài đang làm** (từng câu đã chọn, đúng hay sai, số câu đúng tạm tính; chưa có điểm vì chỉ chấm khi chốt bài); đổi cài đặt xem kết quả bất cứ lúc nào (ví dụ công bố điểm sau khi thi) | Tùy cài đặt của kỳ thi: không thấy điểm, thấy điểm ngay khi bài kết thúc, hoặc thấy điểm và **đáp án sau khi kỳ thi đóng** |
| Tab **Đề thi** của kỳ thi đã mở: **sửa đáp án** của câu đánh nhầm, **hủy câu** sai đề (tính đúng cho mọi bài; mọi bài đã nộp được **chấm lại** ngay) hoặc **thêm/sửa lời giải** (không chấm lại), kèm lựa chọn sửa luôn câu gốc trong ngân hàng ([ADR-0027](docs/adr/0027-sua-dap-an-va-huy-cau-trong-ky-thi.md)) | Trang kết quả báo điểm **đã được chấm lại**, câu nào bị hủy và hiện **lời giải** cùng đáp án sau khi kỳ thi đóng |
| | "Kỳ thi của tôi" có hai tab: **Sắp tới** (kỳ thi chưa mở, đang mở mà chưa làm, bài đang làm dở; kỳ thi đang diễn ra tách riêng lên đầu, kèm thời gian tới lúc đóng) và **Lịch sử điểm** (bảng bài đã làm xong với lúc kết thúc, số câu đúng, điểm; cả kỳ thi đã đóng hay bị hủy mà không làm bài) |

**Hệ thống tự đảm bảo:**
- **Tự chấm** ngay khi nộp, cả trắc nghiệm, nhiều đáp án, đúng sai và trả lời ngắn
- Không cho sửa đáp án sau khi đã nộp, hết giờ hoặc bị khóa (ân hạn 5 giây cho độ trễ mạng sát giờ)
- Bài chưa nộp khi hết giờ được **server tự chốt** (trạng thái `EXPIRED`, sau khi hết 5 giây ân hạn) và chấm điểm từ đáp án đã lưu, kể cả khi học sinh đã đóng trình duyệt; giáo viên phân biệt được bài tự nộp và bài hết giờ
- Không bao giờ gửi đáp án đúng xuống trình duyệt khi học sinh đang làm bài
- **Giới hạn nhập sai mã kỳ thi**: một tài khoản nhập sai quá 5 lần trong 15 phút thì bị tạm chặn nhập mã 15 phút, để chống dò mã

### 3.4. Giám sát kỳ thi (`proctoring`)

Màn hình giám sát của giáo viên, cập nhật định kỳ bằng polling:

| Giáo viên xem được | Giáo viên can thiệp được |
|---|---|
| Ai chưa vào (kỳ thi giao cho lớp), đang ở phòng chờ, đang làm, đã nộp | **Cộng thêm giờ** cho một học sinh |
| Tiến độ từng học sinh (đã trả lời bao nhiêu câu, đang xem câu nào) và thời gian còn lại | **Khóa bài** của học sinh vi phạm |
| **Trạng thái kết nối** (trực tuyến / mất kết nối qua heartbeat 15 giây, ngưỡng 45 giây) và bộ lọc học sinh mất kết nối | |
| **Sự kiện bất thường** (rời tab, thoát toàn màn hình, mở ứng dụng khác) và nhật ký chi tiết của từng học sinh | |

Sự kiện bất thường và nhịp heartbeat do **trình duyệt học sinh** tự báo, và chỉ hoạt động khi kỳ thi đang **bật giám sát**. Khi đó đề chỉ hiện lúc học sinh ở toàn màn hình, thoát ra thì đề bị che tới khi vào lại (trình duyệt không hỗ trợ toàn màn hình như iPhone thì không che). Kỳ thi tắt giám sát thì học sinh làm bài không cần toàn màn hình, không bị ghi rời tab và không theo dõi kết nối; vi phạm đã ghi trước khi tắt vẫn còn ([ADR-0022](docs/adr/0022-che-do-giam-sat-cua-ky-thi.md), [ADR-0031](docs/adr/0031-heartbeat-phat-hien-mat-ket-noi.md)). Mất kết nối chỉ hiển thị trạng thái để giáo viên hỗ trợ (không ghi vào nhật ký vi phạm).

### 3.5. Lớp học (`classroom`)

Giáo viên quản lý ở mục **Lớp học**, học sinh ở tab **Lớp của tôi** ([ADR-0037](docs/adr/0037-lop-hoc-va-giao-ky-thi-cho-lop.md)).

- Giáo viên tạo, đổi tên, lưu trữ và khôi phục lớp; hai lớp đang dùng không trùng tên; khóa nhận thành viên, đổi mã lớp; **duyệt** hoặc từ chối học sinh xin vào (từng em hoặc tất cả), xóa thành viên và cho vào lại
- Học sinh xin vào lớp bằng **mã lớp** 8 ký tự hoặc link `/join-class/<mã>`, giáo viên duyệt rồi mới thấy và vào được kỳ thi của lớp; sai 5 lần trong 15 phút thì bị tạm chặn 15 phút
- Học sinh hủy được yêu cầu đang chờ duyệt; đã vào lớp thì chỉ giáo viên xóa được
- Học sinh bị từ chối hoặc bị xóa khỏi lớp không tự vào lại bằng mã được

Giao kỳ thi cho lớp (phần này nằm ở `examination`):

- Lúc tạo kỳ thi, giáo viên chọn **vào bằng mã** hoặc **giao cho lớp** (một hoặc nhiều lớp, đổi được tới khi kỳ thi đóng)
- Học sinh trong lớp thấy kỳ thi trong "Kỳ thi của tôi" và vào thẳng, không cần mã; người ngoài lớp nhập đúng mã thì được nhắc vào lớp trước
- Xem kỳ thi của một lớp bằng `?classroomId=`, kèm số học sinh trong lớp đã vào trên sĩ số
- Bảng điểm và màn giám sát hiện cả học sinh **chưa vào** (đóng kỳ thi rồi thì là **vắng**), lọc được theo từng lớp; người vắng không tính vào điểm trung bình
- Lúc đóng, danh sách lớp được chụp lại, nên lớp đổi người không làm đổi kết quả cũ

### 3.6. Thông báo (`notification`)

Học sinh và giáo viên có biểu tượng chuông ở thanh đầu trang với số thông báo chưa đọc (còn thông báo chưa đọc thì chuông rung từng đợt); bấm một thông báo thì tới trang liên quan ([ADR-0038](docs/adr/0038-module-thong-bao-theo-su-kien.md)).

| Học sinh được báo khi | Giáo viên được báo khi |
|---|---|
| Được giao kỳ thi qua lớp | Có bài mới kết thúc, gộp theo kỳ thi |
| Kỳ thi được giao hoặc đã tham gia bị hủy | Có học sinh chờ duyệt vào lớp, gộp theo lớp |
| Giáo viên cho xem kết quả trước đó đang ẩn | |
| Được duyệt vào lớp | |

Chuông cập nhật ngay khi có thông báo mới, qua một kết nối SSE cho mỗi tab đang hiện; tab bị ẩn thì đóng kết nối và tải lại khi quay lại. Màn làm bài không có chuông.

Học sinh **đã liên kết email** còn nhận email khi được giao kỳ thi và khi kỳ thi bị hủy; tắt được trong khung chuông. Email gửi theo hàng đợi, lỗi thì thử lại sau 1, 5 và 30 phút, quá giờ đóng kỳ thi thì không gửi nữa. Mỗi ngày gửi tối đa `NOTIFICATION_EMAIL_DAILY_LIMIT` email (mặc định 200), để hạn mức SMTP còn đủ cho mã OTP.

### 3.7. Ngoài phạm vi MVP

| Tính năng | Ghi chú |
|---|---|
| Câu hỏi tự luận, giáo viên chấm tay | Khi đó tách module `grading` riêng |
| Chấm lại, hủy câu hỏi sai đáp án trong kỳ thi đang diễn ra | |
| Làm lại nhiều lần (chế độ luyện tập) | Thêm `maxAttempts` cho kỳ thi |
| Ngân hàng câu hỏi dùng chung, gắn tag, đề động bốc câu riêng cho từng ca thi, câu hỏi chùm | Đã có phân loại môn › chuyên đề › mức độ và bốc câu theo ma trận vào đề tĩnh ([ADR-0035](docs/adr/0035-phan-loai-cau-hoi-va-boc-cau-tu-dong.md)) |
| Phiên bản đề | Hiện tại dùng snapshot lúc mở kỳ thi |
| Giám sát realtime bằng SSE/WebSocket, phát hiện học sinh mất kết nối | MVP dùng polling, không có heartbeat ([ADR-0019](docs/adr/0019-mvp-khong-co-heartbeat.md)); SSE mới dùng cho phòng chờ ([ADR-0024](docs/adr/0024-sse-cho-phong-cho.md)) và chuông thông báo ([ADR-0038](docs/adr/0038-module-thong-bao-theo-su-kien.md)) |
| Biên dịch TikZ trên server, ảnh trong từng lựa chọn, dọn ảnh không còn dùng | Hiện giáo viên tải SVG đã biên dịch, mỗi câu một ảnh ([ADR-0023](docs/adr/0023-anh-cau-hoi-luu-tren-o-dia.md)) |
| Thống kê, báo cáo nâng cao | |

## 4. System Architecture (Kiến trúc hệ thống)

### 4.1. Tổng quan

Một ứng dụng Spring Boot duy nhất (**modular monolith**), deploy một lần, dùng chung một database. Bên trong chia thành 6 module độc lập về nghiệp vụ.

![Kiến trúc tổng quan: trình duyệt của giáo viên và học sinh gọi REST qua Spring Security vào bốn module, dùng chung một database PostgreSQL](docs/images/kien-truc-tong-quan.png)

### 4.2. Module và hướng phụ thuộc

```mermaid
flowchart RL
    PR["proctoring"] -->|"ExaminationApi<br/>trạng thái bài làm,<br/>cộng giờ, khóa bài"| EX["examination"]
    EX -->|"ExamDesignApi<br/>kiểm tra đề, lấy snapshot đề"| ED["examdesign"]
    EX -->|"IdentityApi<br/>tên học sinh trên bảng điểm"| ID["identity"]
    EX -->|"ClassroomApi<br/>lớp được giao, ai thuộc lớp"| CL["classroom"]
    PR -->|"IdentityApi<br/>tên học sinh"| ID
    CL -->|"IdentityApi<br/>tên học sinh, giáo viên"| ID
    NO["notification"] -.->|"nghe event"| EX
    NO -.->|"nghe event"| CL
    NO -->|"ClassroomApi<br/>học sinh của lớp"| CL
    NO -->|"IdentityApi<br/>email để gửi thư"| ID
```

- **Mũi tên là chiều phụ thuộc**, cũng là chiều gọi: `A → B` nghĩa là A gọi Api của B; nét đứt là A nghe event của B. Sơ đồ vẽ các lời gọi có trong code.
- `examdesign` không gọi module nào: ID giáo viên lấy từ token ([ADR-0015](docs/adr/0015-lay-nguoi-dang-nhap-qua-authentication-principal.md)). Chiều **được phép** phụ thuộc như dưới đây ([ADR-0004](docs/adr/0004-public-api-va-chieu-phu-thuoc.md), [ADR-0037](docs/adr/0037-lop-hoc-va-giao-ky-thi-cho-lop.md)): sau này `examdesign` cần gọi `identity` thì được, nhưng không module nào được gọi ngược chiều.
  ```
               ┌── examdesign ◀──┐
  identity ◀───┤                 ├── examination ◀── proctoring
               └── classroom  ◀──┘
  ```
- `classroom` không biết đề hay kỳ thi, và `examdesign` không biết lớp học. Lớp chỉ nối vào kỳ thi, ở `examination`.
- Cần kết quả để làm tiếp thì **gọi Api** đồng bộ; đây vẫn là cách giao tiếp chính. Chỉ báo việc đã xảy ra cho module mà mình không được phụ thuộc thì **phát event** ([ADR-0038](docs/adr/0038-module-thong-bao-theo-su-kien.md)).
- `notification` dùng `identity`, `classroom`, `examination`; không module nào biết `notification`. Nó nghe event sau khi bên phát commit, trên thread khác, nên lỗi thông báo không ảnh hưởng nghiệp vụ.
- Không có mũi tên nào đi ra từ `examination` tới `proctoring`: `examination` không biết `proctoring` tồn tại.
- Mọi module được dùng `shared` (`ErrorCode`, `BusinessException`, `PageResponse`, `GlobalExceptionHandler`, `FileStorage`, `EmailSender`). `shared` không phụ thuộc module nào và không chứa logic nghiệp vụ.

### 4.3. Cấu trúc bên trong một module

```
vn.exampractice.examination
├── ExaminationApi.java     ← public: cổng gọi đồng bộ cho module khác
├── dto/                    ← public: record dùng trong Api
├── event/                  ← public: record phát cho module khác nghe (nếu có)
└── internal/               ← package phẳng, mặc định package-private
    ├── *Controller         ← nhận HTTP, chuyển DTO
    ├── *Service            ← điều phối: transaction, tải, gọi entity, lưu
    ├── entity              ← dữ liệu + luật nghiệp vụ, không setter
    ├── *Repository         ← Spring Data, truy vấn và lưu
    ├── ExaminationApiImpl  ← cài đặt Api, chuyển tiếp vào service
    └── ExaminationErrorCode
```

Luồng trong module: `Controller → Service → Entity`, `Service → Repository`. Entity không gọi service hay repository.

### 4.4. Luồng chính của một kỳ thi

```mermaid
sequenceDiagram
    actor GV as Giáo viên
    actor HS as Học sinh
    participant EX as examination
    participant ED as examdesign
    participant PR as proctoring

    GV->>EX: Mở kỳ thi
    EX->>ED: getExamSnapshot(examId, teacherId)
    ED-->>EX: Nội dung đề
    HS->>EX: Nhập mã, bắt đầu làm bài
    loop Trong lúc làm bài
        HS->>EX: Lưu đáp án
        HS->>PR: Sự kiện bất thường
        GV->>PR: Polling màn hình giám sát
        PR->>EX: getSessionAttempts(sessionId, teacherId)
        EX-->>PR: Trạng thái, tiến độ, hạn chót
    end
    HS->>EX: Nộp bài, tự chấm
```

### 4.5. Ràng buộc kiến trúc

Cột **Đảm bảo bởi** cho biết ràng buộc được kiểm tra ở đâu: **compiler** (lỗi khi build), **ArchUnit** (lỗi khi chạy `./mvnw test`), **runtime** (lỗi khi khởi động), **test** (test JUnit thường), hoặc **review** (dựa vào người review). Các rule ArchUnit nằm trong `ModuleBoundaryTest` (ranh giới module) và `CodingConventionTest` (quy ước viết code). Cột **ADR** trỏ tới bản ghi giải thích lý do.

| # | Ràng buộc | Đảm bảo bởi | ADR |
|---|---|---|---|
| 1 | Module chỉ dùng phần công khai của module khác (Api, `dto`, `event`); không chạm vào `internal` | Compiler (package-private) + ArchUnit | [0004](docs/adr/0004-public-api-va-chieu-phu-thuoc.md), [0005](docs/adr/0005-ep-ranh-gioi-module.md) |
| 2 | Phụ thuộc một chiều theo sơ đồ ở mục 4.2, không có vòng; `examdesign` và `classroom` không biết nhau, `classroom` không biết kỳ thi; không module nào biết `notification` | ArchUnit | [0004](docs/adr/0004-public-api-va-chieu-phu-thuoc.md), [0037](docs/adr/0037-lop-hoc-va-giao-ky-thi-cho-lop.md), [0038](docs/adr/0038-module-thong-bao-theo-su-kien.md) |
| 3 | `examination` không biết `proctoring`. `proctoring` lấy trạng thái bài làm và gửi lệnh của giáo viên qua `ExaminationApi` | ArchUnit | [0004](docs/adr/0004-public-api-va-chieu-phu-thuoc.md), [0011](docs/adr/0011-giam-sat-hoi-qua-examination-api.md) |
| 4 | Mỗi module chỉ đọc và ghi bảng của mình; tên bảng có tiền tố `identity_`, `design_`, `class_`, `exam_`, `proctor_`, `notify_` | ArchUnit (tiền tố) + review (truy vấn) | [0006](docs/adr/0006-flyway-va-du-lieu-theo-module.md) |
| 5 | Liên kết giữa module và giữa các thực thể chính chỉ bằng ID; không có foreign key xuyên module | ArchUnit (không `@ManyToOne`) + review (migration) | [0007](docs/adr/0007-flat-id-linking.md) |
| 6 | Entity không ra khỏi module; Api và controller chỉ trả DTO | Compiler + ArchUnit | [0004](docs/adr/0004-public-api-va-chieu-phu-thuoc.md) |
| 7 | Một transaction chỉ ghi vào một module | Review | [0006](docs/adr/0006-flyway-va-du-lieu-theo-module.md) |
| 8 | Luật nghiệp vụ nằm trong entity; entity không có setter | ArchUnit (không setter) + review (luật nghiệp vụ) | [0008](docs/adr/0008-khong-lombok-mapstruct.md) |
| 9 | Schema chỉ thay đổi qua migration Flyway | Runtime (Hibernate `validate`) | [0006](docs/adr/0006-flyway-va-du-lieu-theo-module.md) |
| 10 | `shared` không phụ thuộc module nào và không chứa logic nghiệp vụ | ArchUnit (phụ thuộc) + review (logic nghiệp vụ) | [0004](docs/adr/0004-public-api-va-chieu-phu-thuoc.md) |
| 11 | Không dùng Lombok, MapStruct | Test (thư viện không có trên classpath) | [0008](docs/adr/0008-khong-lombok-mapstruct.md) |
| 12 | Hạn chót luôn tính theo giờ server; mọi thao tác ghi lên bài làm kiểm tra trạng thái và hạn chót trong entity; `Attempt` có `@Version`, mọi thao tác ghi tăng version và tự thử lại tối đa 3 lần khi xung đột | Review | [0013](docs/adr/0013-xu-ly-het-gio-lam-bai.md), [0017](docs/adr/0017-thu-lai-khi-xung-dot-optimistic-locking.md) |
| 13 | Enum trong entity lưu dạng chuỗi (`@Enumerated(EnumType.STRING)`), không lưu số thứ tự | ArchUnit | — |
| 14 | Controller không dùng repository trực tiếp; đi qua service | ArchUnit | — |

### 4.6. Trạng thái và dữ liệu

| Tài liệu | Nội dung |
|---|---|
| [docs/state-machines.md](docs/state-machines.md) | Vòng đời của kỳ thi, bài làm, câu hỏi và đề: trạng thái, ai được chuyển, điều kiện, tác động |
| [docs/database.md](docs/database.md) | Bảng của từng module (sơ đồ ER), tham chiếu giữa các module, index |

## 5. Chạy dự án

**Yêu cầu:** JDK 21, PostgreSQL đang chạy, và Docker đang chạy nếu muốn chạy test ([ADR-0014](docs/adr/0014-chi-dung-postgresql-test-bang-testcontainers.md)). Chạy giao diện cần thêm Node.js 24.

Chuẩn bị một lần:

1. Tạo database:

   ```sql
   CREATE DATABASE exam_practice;
   ```

2. Tạo file `.env` từ mẫu rồi điền giá trị thật (`DB_PASSWORD`, `JWT_SECRET`…). File `.env` không được commit.

   ```bash
   cp .env.example .env
   ```

   Tạo `JWT_SECRET` ngẫu nhiên:

   ```bash
   openssl rand -base64 48
   ```

Chạy ứng dụng (Flyway tự tạo bảng khi khởi động):

```bash
./mvnw spring-boot:run
```

Ứng dụng đọc cấu hình từ biến môi trường và từ file `.env` ở thư mục chạy; biến môi trường thật được ưu tiên hơn. Danh sách biến và ý nghĩa: [`.env.example`](.env.example). Trên server, đặt các biến này làm biến môi trường thật, không dùng file `.env`.

Ảnh câu hỏi lưu trong thư mục `STORAGE_DIR` (mặc định `./data/uploads`, không commit). Trên server, đặt thư mục này **ngoài thư mục code** để deploy không làm mất ảnh, và sao lưu cùng database.

Gửi email (mã OTP liên kết email và quên mật khẩu, [ADR-0032](docs/adr/0032-lien-ket-email-va-quen-mat-khau-bang-otp.md); thông báo kỳ thi, [ADR-0038](docs/adr/0038-module-thong-bao-theo-su-kien.md)): mặc định `MAIL_ENABLED=false`, email **không được gửi** mà được ghi ra log server (dòng `[MAIL-LOG]`, có cả mã OTP), đủ để thử trên máy. Muốn gửi thật thì đặt `MAIL_ENABLED=true` và điền `MAIL_HOST`, `MAIL_PORT`, `MAIL_USERNAME`, `MAIL_PASSWORD`, `MAIL_FROM` theo nhà cung cấp SMTP (Brevo, Resend, Gmail App Password…). Gmail phải bật xác minh 2 bước và dùng mật khẩu ứng dụng, không dùng mật khẩu đăng nhập.

Chạy test (tự bật PostgreSQL trong Docker bằng Testcontainers, không đụng tới database trên máy):

```bash
./mvnw test
```

Chạy giao diện, khi backend đang chạy ở cổng 8080; mở http://localhost:5173:

```bash
cd frontend
npm install
npm run dev
```

Kiểm tra giao diện: `npm run typecheck`, `npm run test`, `npm run build`.

---

## 6. API Documentation (Tài liệu API & Chuẩn giao tiếp)

Phần này là **hợp đồng giữa backend và frontend**. Mọi endpoint mới phải tuân theo các quy ước dưới đây.

### 6.1. Tra cứu tài liệu tự động

Khi ứng dụng đang chạy:

| Tài liệu | Đường dẫn |
|---|---|
| Swagger UI (xem và gọi thử API) | `http://localhost:8080/swagger-ui.html` |
| OpenAPI JSON (dùng để sinh client) | `http://localhost:8080/v3/api-docs` |

Gọi thử API cần đăng nhập trên Swagger UI: gọi `POST /api/auth/login`, copy `accessToken`, bấm **Authorize** rồi dán token (không gõ chữ `Bearer`). Các request sau tự gửi kèm header `Authorization`.

Swagger UI cho biết **có những endpoint nào và dữ liệu ra sao**. Tài liệu này quy định **cách mọi endpoint phải hành xử**.

### 6.2. Quy ước chung

| Hạng mục | Quy ước | Ví dụ |
|---|---|---|
| Đường dẫn gốc | Mọi API nằm dưới `/api` | `/api/exam/...` |
| Tiền tố theo module | Mỗi module một tiền tố (xem bảng dưới) | `/api/design/questions` |
| Tên tài nguyên | Danh từ số nhiều, chữ thường, nối bằng `-` | `/api/exam/sessions`, `/api/proctor/attempts/{attemptId}/events` |
| Hành động không phải CRUD | Động từ đặt sau tài nguyên, dùng `POST` | `POST /api/exam/attempts/42/submit` |
| Tên field JSON | `camelCase` | `startedAt`, `answeredCount` |
| Giá trị enum | `UPPER_SNAKE_CASE` | `IN_PROGRESS`, `SUBMITTED` |
| ID | Số nguyên (`Long`) | `42` |
| Thời gian | ISO-8601, theo **UTC** (`Instant`) | `"2026-11-20T01:45:00Z"` |
| Bảng mã | UTF-8 | |

Frontend tự chuyển thời gian sang giờ địa phương khi hiển thị. Backend luôn nhận và trả về giờ UTC.

**Tiền tố và quyền truy cập theo module:**

| Module | Tiền tố | Ai được gọi |
|---|---|---|
| `identity` | `/api/auth/**` | Công khai (đăng ký, đăng nhập, làm mới phiên, đăng xuất; quên mật khẩu: `POST /api/auth/forgot-password`, `/verify-reset-otp`, `/reset-password`) |
| `identity` | `/api/users/**` | Mọi người đã đăng nhập (`GET /api/users/me`: người đang đăng nhập; `PUT /api/users/me/password`: tự đổi mật khẩu; `POST /api/users/me/email/request-code` và `/confirm`: liên kết hoặc đổi email) |
| `identity` | `/api/admin/users/**` | ADMIN: quản lý tài khoản ([ADR-0030](docs/adr/0030-vai-tro-quan-tri-admin.md)) |
| `examdesign` | `/api/admin/exams/**` | ADMIN: xem đề của mọi giáo viên, chỉ đọc |
| `examination` | `/api/admin/sessions/**` | ADMIN: xem kỳ thi của mọi giáo viên, chỉ đọc |
| `examdesign` | `/api/design/**` | TEACHER |
| `classroom` | `/api/classrooms/**` | TEACHER quản lý lớp; STUDENT vào lớp (`POST /api/classrooms/join`) và xem lớp của mình (`GET /api/classrooms/mine`) |
| `shared` | `GET /api/files/{key}` | Công khai: ảnh câu hỏi, vì thẻ `<img>` không gửi được token; key không đoán được ([ADR-0023](docs/adr/0023-anh-cau-hoi-luu-tren-o-dia.md)) |
| `examination` | `/api/exam/**` | STUDENT và TEACHER (kiểm tra chi tiết trong từng endpoint) |
| `proctoring` | `/api/proctor/**` | STUDENT gửi sự kiện; TEACHER xem màn hình giám sát, cộng giờ, khóa bài |
| `notification` | `/api/notifications/**` | Mọi người đã đăng nhập, chỉ thấy thông báo của mình |

Bảng trên chỉ là **phân quyền thô theo tiền tố**. Quyền theo dữ liệu (học sinh chỉ xem bài của mình, giáo viên chỉ giám sát kỳ thi của mình) do từng module tự kiểm tra.

### 6.3. Xác thực

Mọi request (trừ `/api/auth/**`) phải gửi kèm JWT:

```http
Authorization: Bearer <access-token>
```

| Tình huống | Kết quả |
|---|---|
| Thiếu token, token sai hoặc hết hạn | `401` với `code = UNAUTHENTICATED` |
| Token hợp lệ nhưng không đủ quyền | `403` với `code = FORBIDDEN` |

Access token sống 15 phút; giao diện chỉ giữ nó trong bộ nhớ, mở lại trang thì lấy token mới bằng `POST /api/auth/refresh`. Đăng nhập còn đặt cookie httpOnly `refresh_token` (sống 24 giờ, chỉ gửi tới `/api/auth`). Access token hết hạn thì gọi `POST /api/auth/refresh` để nhận access token mới; cookie được thay bằng refresh token mới. `POST /api/auth/logout` thu hồi refresh token và xóa cookie ([ADR-0029](docs/adr/0029-refresh-token-trong-cookie.md)).

Giao diện chạy khác địa chỉ với API (khác tên miền hoặc cổng) thì thêm địa chỉ đó vào `CORS_ALLOWED_ORIGINS` ([`.env.example`](.env.example)). Cookie refresh token chỉ dùng được khi giao diện gọi API cùng địa chỉ (qua Vite proxy hoặc nginx).

### 6.4. HTTP method và status code khi thành công

| Thao tác | Method | Status | Body |
|---|---|---|---|
| Lấy một đối tượng | `GET` | `200 OK` | DTO |
| Lấy danh sách | `GET` | `200 OK` | `PageResponse<DTO>` |
| Tạo mới | `POST` | `201 Created` + header `Location` | DTO vừa tạo |
| Cập nhật toàn bộ | `PUT` | `200 OK` | DTO sau khi cập nhật |
| Cập nhật một phần | `PATCH` | `200 OK` | DTO sau khi cập nhật |
| Xóa | `DELETE` | `204 No Content` | trống |
| Hành động không cần trả dữ liệu (lưu đáp án, báo sự kiện giám sát) | `POST` / `PUT` | `204 No Content` | trống |

### 6.5. Response thành công

**Không bọc** trong `ApiResponse` hay `data`. Trả thẳng DTO; ý nghĩa thành công/thất bại nằm ở HTTP status.

```http
GET /api/exam/attempts/42
200 OK
Content-Type: application/json
```
```json
{
  "id": 42,
  "sessionId": 7,
  "status": "IN_PROGRESS",
  "deadline": "2026-11-20T01:45:00Z",
  "answeredCount": 5,
  "totalQuestions": 10
}
```

#### 6.5.1. Phân trang

Tham số query:

| Tham số | Ý nghĩa | Mặc định |
|---|---|---|
| `page` | Số trang, **bắt đầu từ 0** | `0` |
| `size` | Số phần tử mỗi trang (tối đa `100`) | `20` |
| `sort` | `field,asc` hoặc `field,desc`, có thể lặp lại | tùy endpoint |

```http
GET /api/design/questions?page=0&size=20&sort=createdAt,desc
```
```json
{
  "content": [ { "id": 1, "content": "..." } ],
  "page": 0,
  "size": 20,
  "totalElements": 135,
  "totalPages": 7
}
```

Không trả thẳng `Page` của Spring Data ra API; luôn chuyển sang `PageResponse`.

### 6.6. Response lỗi: ProblemDetail (RFC 9457)

Mọi lỗi đều trả về **cùng một định dạng** với `Content-Type: application/problem+json`.

| Field | Bắt buộc | Ai điền | Ý nghĩa |
|---|---|---|---|
| `type` | có | Spring | Luôn là `about:blank` |
| `title` | có | Spring | Tên của status code, ví dụ `"Conflict"` |
| `status` | có | Backend | Trùng với HTTP status |
| `detail` | có | Backend | Mô tả lỗi bằng **tiếng Việt**, hiển thị được cho người dùng |
| `instance` | có | Spring | Đường dẫn request gây lỗi |
| `code` | có | Backend | **Mã lỗi máy đọc được.** Frontend xử lý theo field này |
| `timestamp` | có | Backend | Thời điểm lỗi (UTC), để đối chiếu log |
| `errors` | chỉ lỗi validation | Backend | Danh sách lỗi theo từng field |

**Lỗi nghiệp vụ:**

```http
PUT /api/exam/attempts/42/answers/3
409 Conflict
Content-Type: application/problem+json
```
```json
{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "detail": "Bài thi đã hết giờ",
  "instance": "/api/exam/attempts/42/answers/3",
  "code": "ATTEMPT_EXPIRED",
  "timestamp": "2026-11-20T01:45:12Z"
}
```

**Lỗi validation:**

```json
{
  "type": "about:blank",
  "title": "Bad Request",
  "status": 400,
  "detail": "Dữ liệu không hợp lệ",
  "instance": "/api/design/questions",
  "code": "VALIDATION_FAILED",
  "timestamp": "2026-11-20T01:45:12Z",
  "errors": [
    { "field": "content", "message": "Không được để trống" },
    { "field": "options", "message": "Cần ít nhất 2 lựa chọn" }
  ]
}
```

**Nguyên tắc cho frontend:**
- Kiểm tra **HTTP status** để biết thành công hay thất bại.
- Dựa vào **`code`** để quyết định xử lý (chuyển màn hình, hiện thông báo riêng…). Không so sánh chuỗi `detail`.
- `detail` dùng để hiển thị khi không có cách xử lý riêng cho `code` đó.

### 6.7. Mã lỗi

- `code` viết dạng `UPPER_SNAKE_CASE`, mô tả **điều gì đã xảy ra**: `ATTEMPT_EXPIRED`, không phải `ERROR_01`.
- Một `code` luôn đi kèm một status cố định.
- Danh sách đầy đủ các mã lỗi: **[docs/error-codes.md](docs/error-codes.md)**.

### 6.8. Quy tắc cho backend

1. Controller trả về **DTO (record)**, không bao giờ trả entity.
2. Lỗi nghiệp vụ: **ném `BusinessException`** (trong `shared`) với một hằng `ErrorCode`. Mỗi module có enum mã lỗi riêng; mỗi hằng mang sẵn `code`, status và thông điệp mặc định, nên không bao giờ truyền status khi ném lỗi. Không `try/catch` trong controller để tự tạo response lỗi.
3. Mọi exception được chuyển thành `ProblemDetail` tại **một chỗ duy nhất**: `GlobalExceptionHandler`.
4. Lỗi `401`/`403` do Spring Security trả về **trước khi** request đến controller, nên không đi qua `GlobalExceptionHandler`. Chúng được xử lý bởi `AuthenticationEntryPoint` và `AccessDeniedHandler` để trả cùng định dạng `ProblemDetail`.
5. `detail` **không bao giờ** chứa stack trace, câu SQL, tên class hay thông tin nội bộ.
6. Validate đầu vào bằng Bean Validation (`@Valid`, `@NotBlank`, `@Size`…) trên DTO request, với thông điệp tiếng Việt.
7. **Không dùng Lombok, MapStruct.** DTO là `record`, chuyển đổi viết tay từng field:
   - DTO dùng trong module (request/response của REST API): hàm static `from(...)` đặt trong chính DTO.
   - DTO của Api công khai (`<module>/dto/`): chuyển đổi trong `internal` (ví dụ trong `ExaminationApiImpl`), vì phần công khai không được phụ thuộc vào entity.
8. **Liên kết entity bằng ID (Flat ID Linking).** Giữa các module và giữa các thực thể chính chỉ lưu ID, không dùng `@ManyToOne`/`@OneToMany`. Khi cần dữ liệu liên quan: gom ID rồi lấy một lần bằng `IN (...)`, không gọi `findById` trong vòng lặp.
   - **Chỉ dùng `@OneToMany` khi thỏa đủ cả bốn điều kiện:** danh sách con nhỏ và có giới hạn; phần tử con không có ý nghĩa khi đứng riêng; luôn tải và lưu cùng với cha; quan hệ một chiều, có `@JoinColumn`, `cascade = ALL` và `orphanRemoval = true`.
   - Hiện có `Attempt` → `Answer` và `Exam` → câu hỏi trong đề (`design_exam_question`). Không có repository riêng cho thực thể con; mọi thay đổi đi qua hàm của cha (`attempt.saveAnswer(...)`).
   - Danh sách lớn hoặc tăng mãi (bài làm của một kỳ thi, câu hỏi của giáo viên): lưu ID ở phía con và truy vấn qua repository, có phân trang khi cần.

### 6.9. Checklist khi thêm endpoint mới

- [ ] Đường dẫn đúng tiền tố của module và đúng quy ước đặt tên
- [ ] Đúng method và status code thành công theo [mục 6.4](#64-http-method-và-status-code-khi-thành-công)
- [ ] Request và response đều là DTO; request có validation
- [ ] Đã kiểm tra quyền theo dữ liệu (không chỉ theo vai trò)
- [ ] Mã lỗi mới (nếu có) đã được thêm vào [docs/error-codes.md](docs/error-codes.md)
- [ ] Endpoint hiển thị đúng trên Swagger UI; tham số `Pageable` có `@ParameterObject` để hiện thành `page`, `size`, `sort`; endpoint công khai có `@SecurityRequirements` rỗng

---

## 7. Development / Contribution (Quy chuẩn phát triển & Đóng góp)

### 7.1. Chuẩn bị môi trường

- **JDK 21.** Không cần cài Maven, dùng `./mvnw` có sẵn.
- **PostgreSQL** cho chạy ứng dụng và **Docker** cho chạy test; cách cài đặt xem [mục 5](#5-chạy-dự-án).
- **Không cần plugin Lombok** cho IDE; dự án không dùng Lombok ([ADR-0008](docs/adr/0008-khong-lombok-mapstruct.md)).
- **Không commit secret thật** (mật khẩu, khóa). Secret chỉ nằm trong `.env` trên máy mình hoặc biến môi trường của server; `application.yaml` chỉ tham chiếu tên biến. Thêm biến cấu hình mới thì thêm vào `.env.example` cùng commit, kèm chú thích ý nghĩa và cách tạo giá trị.

### 7.2. Quy trình làm việc

1. Tạo nhánh mới từ nhánh chính `main`, mỗi nhánh một việc. Không commit thẳng lên `main`; mọi thay đổi vào `main` qua pull request.
2. Viết code và test; cập nhật tài liệu liên quan trong cùng nhánh ([mục 7.5](#75-thêm-tính-năng-vào-một-module)).
3. Chạy `./mvnw test`; **mọi test phải xanh**, kể cả các test kiến trúc. GitHub Actions ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) chạy lại lệnh này cho mỗi pull request vào `main`; CI đỏ thì chưa merge.
4. Mở pull request, mô tả thay đổi gì và vì sao; cần ít nhất một người review ([mục 7.7](#77-review)).

**Tên nhánh:** `<loại>/<module>-<mô-tả-ngắn>`, chữ thường, nối bằng `-`.

| Loại | Dùng khi | Ví dụ |
|---|---|---|
| `feature/` | Thêm tính năng | `feature/examination-join-by-code` |
| `fix/` | Sửa lỗi | `fix/examination-expire-job-double-grading` |
| `docs/` | Chỉ sửa tài liệu | `docs/adr-optimistic-locking` |
| `refactor/` | Đổi cấu trúc code, không đổi hành vi | `refactor/proctoring-monitor-query` |
| `test/` | Chỉ thêm hoặc sửa test | `test/attempt-state-transitions` |

### 7.3. Quy ước commit

- **Tiêu đề** bằng tiếng Việt, bắt đầu bằng động từ, tối đa khoảng 72 ký tự, không có dấu chấm cuối: `Thêm rule kiểm tra quy ước viết code`.
- **Thân** (nếu cần): cách tiêu đề một dòng trống, gạch đầu dòng, nói **thay đổi gì và vì sao**.
- Mỗi commit là **một thay đổi trọn vẹn**, và build phải xanh ở mọi commit.
- Code và tài liệu đi kèm nằm **cùng một commit** (ví dụ mã lỗi mới và dòng tương ứng trong `docs/error-codes.md`), để không có commit nào chứa link hỏng hay tài liệu lệch với code.

### 7.4. Kiểm thử

| Loại | Ở đâu | Kiểm tra gì |
|---|---|---|
| Kiến trúc | `ModuleBoundaryTest`, `CodingConventionTest`, `NoCodeGenerationLibrariesTest` | Ranh giới module và quy ước viết code ([mục 4.5](#45-ràng-buộc-kiến-trúc)) |
| Khởi động | `ExamPracticeApplicationTests` (PostgreSQL qua Testcontainers) | Ứng dụng khởi động được, migration Flyway chạy được, entity khớp schema |
| Unit | Cạnh entity | Luật nghiệp vụ và chuyển trạng thái ([docs/state-machines.md](docs/state-machines.md)) |
| Integration | MockMvc | Status code, định dạng ProblemDetail và `code`, phân quyền |

Test cho code của một module đặt **cùng package** với code đó (ví dụ `src/test/java/vn/exampractice/examination/internal/`), để truy cập được các class package-private.

### 7.5. Thêm tính năng vào một module

- [ ] Code đặt đúng cấu trúc module ([mục 4.3](#43-cấu-trúc-bên-trong-một-module)); class trong `internal` mặc định package-private
- [ ] Cần dữ liệu hay chức năng của module khác thì gọi qua Api của module đó; thêm hàm vào Api của chính mình là thêm một cam kết, cần cân nhắc ([ADR-0004](docs/adr/0004-public-api-va-chieu-phu-thuoc.md))
- [ ] Đổi schema: thêm migration trong `src/main/resources/db/migration/<module>/`, tên `V<yyyy_MM_dd_HHmm>__<tiền-tố>_<mô_tả>.sql`; enum có `CHECK`; không có foreign key xuyên module; cập nhật [docs/database.md](docs/database.md)
- [ ] Thêm trạng thái hoặc đổi luật chuyển trạng thái: cập nhật [docs/state-machines.md](docs/state-machines.md)
- [ ] Mã lỗi mới: thêm vào enum `ErrorCode` của module và [docs/error-codes.md](docs/error-codes.md)
- [ ] Endpoint mới: theo checklist ở [mục 6.9](#69-checklist-khi-thêm-endpoint-mới)
- [ ] Quyết định ảnh hưởng nhiều module hoặc khó đảo ngược: viết ADR mới trong [docs/adr](docs/adr/README.md); điều chỉnh nhỏ một quyết định đã có thì sửa thẳng ADR đó (quy tắc ở [docs/adr/README.md](docs/adr/README.md#quy-tắc))
- [ ] Unit test cho luật mới trong entity; integration test cho endpoint mới

### 7.6. Quy ước viết code

Không lặp lại ở đây; xem:
- [Mục 4.5](#45-ràng-buộc-kiến-trúc): các ràng buộc kiến trúc và công cụ kiểm tra từng ràng buộc.
- [Mục 6.8](#68-quy-tắc-cho-backend): quy tắc cho backend (DTO, lỗi, mapper, liên kết entity).

### 7.7. Review

Phần máy đã kiểm tra (compiler, ArchUnit, test) thì reviewer không cần soát lại. Reviewer tập trung vào:

- Các ràng buộc có cột **Đảm bảo bởi** là "Review" ở [mục 4.5](#45-ràng-buộc-kiến-trúc): transaction chỉ ghi một module, luật nghiệp vụ nằm trong entity, migration không có foreign key xuyên module, `shared` không chứa logic nghiệp vụ.
- Luật nghiệp vụ có đúng với [docs/state-machines.md](docs/state-machines.md) không, và có test cho các trường hợp biên (hết giờ, sai trạng thái) không.
- `detail` của lỗi không lộ thông tin nội bộ.
- Tài liệu (README, `docs/`) đã được cập nhật cùng code.
