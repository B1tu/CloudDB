# CloudDB Backend – bàn giao và kiểm thử

## Kết quả trên EC2 theo log và xác nhận của người thực hiện

- Maven đạt 21/21 bài, gồm 19 unit test và 2 integration test. JAR đã chạy và health trả UP.
- Smoke test đạt 27 kiểm tra API/JDBC, gồm tạo, đổi mật khẩu, xóa và kiểm tra quyền truy cập. Đã đối chiếu xóa vật lý cho lần thử ID 8.
- Hai POST đồng thời cùng tên trả 201 và 409. Hai khách hàng kết nối được DB của mình và bị từ chối cả hai chiều khi kết nối chéo (42501). DELETE ID 9 và 11 trả 204, GET sau xóa trả 404. Chưa đối chiếu catalog sau lần này.
- Bốn metadata thử nghiệm cũ đã được báo chuyển sang FAILED. Tên vẫn được giữ bởi UNIQUE.

## API
| Method | Path | Thành công |
|---|---|---|
| GET | /actuator/health | 200 |
| POST | /api/auth/register | 201 |
| POST | /api/auth/login | 200 |
| GET | /api/me | 200 |
| GET | /api/admin/test | 200, chỉ ADMIN |
| POST | /api/databases | 201, ACTIVE + username/password một lần |
| GET | /api/databases | 200, chỉ database của mình |
| GET | /api/databases/{id} | 200 |
| POST | /api/databases/{id}/credentials/reset | 200, mật khẩu mới |
| DELETE | /api/databases/{id} | 204 |

API database yêu cầu Bearer token. Không log token/password, không lưu password PostgreSQL dạng rõ trong metadata. Response chứa mật khẩu dùng Cache-Control: no-store. Tên database ASCII chữ thường, bắt đầu bằng chữ cái, tối đa 63 ký tự; postgres, pg_, template và clouddb_ dành riêng. CORS mặc định localhost:3000 và localhost:5173, thay bằng CLOUDDB_CORS_ORIGINS khi deploy. Dùng HTTPS trước khi truyền mật khẩu qua Internet.

## Quy trình cấp phát
1. Kiểm tra tên và database trùng trong metadata/PostgreSQL; kiểm tra quyền provisioner.
2. Commit metadata CREATING; UNIQUE constraint của database_name bảo vệ yêu cầu đồng thời.
3. Tạo role riêng NOLOGIN, không có quyền quản trị; tạo DB với ALLOW_CONNECTIONS false và role khách hàng làm owner.
4. Thu hồi quyền PUBLIC; kiểm tra role không có CONNECT vào DB khác.
5. Gán SCRAM verifier, bật LOGIN và ALLOW_CONNECTIONS. Cập nhật ACTIVE, trả mật khẩu một lần.
6. Khi lỗi, giữ metadata FAILED để đối chiếu. Không tự xóa tài nguyên dở dang hoặc thử lại DDL mù quáng.
7. Reset mật khẩu dùng trạng thái ROTATING; xóa dùng DELETING. Xóa chỉ cho owner, kiểm tra marker role và owner PostgreSQL, không FORCE. Nếu xóa thất bại, DELETE_FAILED cho phép thử lại.

DDL tách transaction metadata. Role riêng sở hữu DB của mình; mặc định không thể kết nối sang DB khác vì PUBLIC CONNECT đã bị thu hồi. Chủ DB có thể chủ động chia sẻ quyền trên DB của mình; nếu cần cưỡng chế cô lập kể cả khi owner cấp quyền cho người khác, dùng giới hạn pg_hba.conf theo từng tenant hoặc hệ thống phân tách cluster. Backend hiện chưa cung cấp cơ chế tự động chỉnh pg_hba.conf.

## Trước khi chạy thực tế
- Trên EC2, DBA chạy phần chỉ đọc của docs/postgresql-readiness.sql. Không áp dụng các lệnh GRANT/REVOKE minh họa trước khi kiểm tra tất cả client đang kết nối.
- Provisioner cần CREATEDB, CREATEROLE, NOSUPERUSER. Management role không cần các quyền này. Cấp CONNECT cụ thể cho role hợp lệ, revoke PUBLIC CONNECT trên mọi DB được phép kết nối. Kiểm tra template1 và các DB đã tồn tại. Backend từ chối provisioning nếu điều kiện thiếu.
- Kiểm tra SSH Tunnel, 4 biến môi trường hiện có. Không mở cổng PostgreSQL ra Internet. Khách hàng dùng tunnel / mạng nội bộ được cấp quyền, không dùng credential quản trị.
- Kiểm tra customer_databases có UNIQUE database_name và database_status chấp nhận CREATING, ACTIVE, FAILED, DELETING, DELETE_FAILED, ROTATING. Nếu schema có CHECK constraint cũ, DBA cập nhật constraint sau khi kiểm tra dữ liệu; ứng dụng không tự migrate.
- Khi gặp PENDING cũ, đối chiếu tài nguyên thực tế trước khi cập nhật.
- Khi process chết ở CREATING, DELETING, ROTATING hoặc khi transaction metadata thất bại sau DDL, quản trị viên đối chiếu pg_database, pg_roles và marker với metadata. Chưa có background reconciliation; không xóa tài nguyên bất định tự động.

## Kiểm thử
Trong thư mục backend:
```powershell
mvn test
mvn spring-boot:run
```
Maven test bình thường cần Maven Central nếu chưa tải surefire-junit-platform. Test Spring context thật chỉ chạy nếu CLOUDDB_LIVE_TESTS=true và cấu hình tunnel/credentials đúng. Chạy kiểm thử chỉ đọc bằng mvn test -Dtest=BackendApplicationTests để xác minh hai DataSource và điều kiện provisioning.
Chỉ chạy script sau khi DBA xác minh điều kiện trên:
```powershell
.\scripts\smoke-api.ps1 -RunProvisioning
```
Script tạo hai tài khoản kiểm thử và một DB ngẫu nhiên, thử quyền của user B, reset mật khẩu, xóa DB kiểm thử trong finally. Hai tài khoản test được giữ. Nếu tạo DB thất bại giữa chừng, kiểm tra metadata FAILED và tài nguyên tồn đọng. Có thể cung cấp `-PsqlPath 'đường dẫn tới psql.exe'` để kiểm tra đăng nhập PostgreSQL, từ chối management/postgres, mật khẩu cũ và mật khẩu mới qua tunnel.

Chạy thử đồng thời và cách ly bằng lệnh dưới đây. Mỗi lần chạy tạo thêm hai tài khoản, giữ lại tài khoản và yêu cầu xóa hai database thử nghiệm.

```powershell
.\scripts\smoke-api.ps1 -RunProvisioning -IsolationRace
```

## Việc cần hoàn tất trên môi trường thật

- Kiểm tra catalog sau bài test đồng thời, khôi phục SSH Tunnel và xử lý lỗi cấp phát giữa chừng.
- Kiểm thử ADMIN thực tế bằng tài khoản đã được cấp quyền.
- Kiểm thử CORS origin frontend thực tế.
- Trước public deployment: HTTPS, giới hạn số database/dung lượng, rate limiting đăng nhập và cấp phát, logging/monitoring không chứa secret, backup, xử lý trạng thái tồn đọng. Không coi các hạng mục này đã có.
