# CloudDB • Quản trị Backend

## Quyền truy cập

Dùng JWT từ POST /api/auth/login trong header Authorization với dạng Bearer <token>. Mọi đường dẫn /api/admin/** yêu cầu ADMIN đang ACTIVE. Thiếu JWT hợp lệ hoặc bị khóa trả 401, USER truy cập trả 403. Không gửi JWT, mật khẩu hoặc mã băm trong ảnh chụp log.

## API

| Phương thức | Đường dẫn | Kết quả |
|---|---|---|
| GET | /api/admin/users?q=an&role=USER&status=ACTIVE&page=0&size=20 | Tìm theo email hoặc họ tên |
| GET | /api/admin/users/15 | id, fullName, email, role, status, createdAt, updatedAt |
| PATCH | /api/admin/users/15/status | JSON có status là DISABLED hoặc ACTIVE. Trả tài khoản sau cập nhật |
| GET | /api/admin/databases?ownerId=15&status=FAILED&q=test | Lọc theo owner, trạng thái, tên database hoặc tên hiển thị |
| GET | /api/admin/databases/2 | id, ownerId, databaseName, displayName, status, createdAt, updatedAt |
| GET | /api/admin/statistics | totalUsers, activeUsers, disabledUsers, admins, totalDatabases, activeDatabases, failedDatabases, deleteFailedDatabases, maxDatabasesPerUser |
| GET | /api/databases/9/size | id, sizeBytes. Chỉ chủ sở hữu hoặc ADMIN, chỉ database ACTIVE |

ID trong ví dụ chỉ minh họa. Danh sách trả items, page, size, totalElements, totalPages. Trang đầu 0, mặc định 20, tối đa 100, ID giảm dần. Các bộ lọc đều tùy chọn. Thống kê đếm metadata kể cả FAILED. Sai tham số trả 400, không tìm thấy hoặc truy cập dung lượng của người khác trả 404, trạng thái không phù hợp hoặc vượt hạn mức trả 409.

## Quy tắc

- PATCH chỉ áp dụng cho USER khác. Không đổi role qua API. Khóa chặn lần gọi API có JWT kế tiếp và đăng nhập mới. Khi mở khóa, JWT cũ chưa hết hạn có thể dùng lại. Kết nối PostgreSQL trực tiếp và mật khẩu database độc lập với trạng thái tài khoản CloudDB.
- Mặc định 3 database mỗi tài khoản. Đặt APP_DATABASE_MAX_PER_USER thành số nguyên dương trước khi chạy JAR để thay đổi. Tất cả trạng thái trừ FAILED chiếm hạn mức. Khóa hàng user trong transaction đặt chỗ để tránh hai request cùng vượt giới hạn. Hạn mức này không giới hạn dung lượng đĩa.
- Trước khi dùng trên EC2, kiểm tra ràng buộc bảng users hỗ trợ DISABLED, ACTIVE và ADMIN. Chưa có tài khoản ADMIN thì dùng một tài khoản riêng đã đăng ký, do người quản trị kiểm soát. DBA phải đối chiếu chính xác email và ID rồi mới cấp quyền. Không chọn tài khoản test ngẫu nhiên.

## Kiểm thử trên máy có SSH Tunnel

Chạy các lệnh trong PowerShell đã cấu hình biến môi trường. Dừng JAR cũ trước khi đóng gói lại.

```powershell
Set-Location D:\CloudDB\backend
$env:CLOUDDB_LIVE_TESTS = "true"
mvn clean package
```

Sau BUILD SUCCESS, chạy java -jar target\backend-0.0.1-SNAPSHOT.jar. Dùng tài khoản ADMIN để kiểm tra các GET, sau đó dùng USER thử nghiệm riêng để kiểm tra khóa và mở khóa. Không thao tác trên tài khoản người dùng thật. Xác minh GET /api/me trả 401 khi bị khóa, đăng nhập thành công sau mở khóa. Dùng một database ACTIVE để đối chiếu sizeBytes với pg_database_size trên PostgreSQL. Không dùng ID đã xóa trong các lần smoke test trước.
