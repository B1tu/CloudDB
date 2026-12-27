# CloudDB trên EC2

## Kiến trúc và kết quả kiểm thử ngày 27/12/2026

Trình duyệt kết nối HTTPS đến Nginx cổng 443. Nginx chuyển tiếp nội bộ đến 127.0.0.1:8181, nơi phục vụ React và chuyển /api/ sang Spring Boot cổng 8080. PostgreSQL trên EC2 dùng cổng 5432. Cổng 5433 trong cấu hình mặc định dành cho phát triển. Giữ 8080 và 8181 trên loopback. Cổng 5432 chỉ nhận kết nối ngoài từ IP được duyệt qua TLS.

| Phạm vi | Kết quả |
|---|---|
| Frontend | 75/75 test đạt sau khi tăng thời gian chờ trang thống kê |
| Backend | 25 đạt, 3 bài kiểm thử trực tiếp chưa bật |
| Truy cập bằng tên miền, đăng ký, đăng nhập, tạo database và xem thống kê | Chủ dự án xác nhận đạt |
| pgAdmin trực tiếp qua TLS, giới hạn kết nối và dữ liệu demo | Chủ dự án xác nhận đạt |
| Phục hồi | Xem kết quả từng lần chạy restore-check.sh |

## Vận hành

Giữ SSH giới hạn theo IP quản trị. Khi đổi IP EC2, cập nhật bản ghi A DuckDNS và kiểm tra DNS trước khi kết nối. Đối chiếu fingerprint SSH với máy chủ đã biết. Không đưa khóa, token, api.env hoặc bản sao dữ liệu lên GitHub.

Dùng frontend/scripts/deploy-ec2.ps1 để cập nhật giao diện sau khi build với VITE_API_BASE_URL=/api. Script public-ec2.sh dành cho cấu hình public ban đầu trên máy hiện tại. Nếu IP thay đổi, truyền IPv4 mới làm đối số đầu tiên.

Chạy bash -n ops-ec2.sh rồi sudo bash ops-ec2.sh trên EC2 sau khi kiểm tra dung lượng trống. Script cần PostgreSQL cổng 5432, certbot.timer và cấu hình Nginx do dự án tạo. Giới hạn trung bình mỗi IP mỗi phút là 3 đăng ký, 10 đăng nhập và 6 lần tạo database, có cho phép một số yêu cầu liên tiếp. Vượt giới hạn trả 429. Người dùng chung mạng có thể chia sẻ hạn mức. Mặc định backend cho phép 3 database mỗi tài khoản. Đây chưa phải hạn mức dung lượng, CPU hay số tài khoản toàn hệ thống.

## Sao lưu và phục hồi

pg_dumpall lưu toàn cụm, gồm vai trò và thông tin xác thực nhạy cảm. Bản nén không mã hóa nằm trong /var/backups/clouddb chỉ root truy cập. Lịch 03:00 Việt Nam, dọn bản từ 7 ngày tuổi sau lần sao lưu thành công. Kiểm tra bằng các lệnh sau.

~~~bash
sudo systemctl list-timers clouddb-backup.timer
sudo journalctl -u clouddb-backup.service -n 30 --no-pager
sudo ls -lh /var/backups/clouddb
sudo certbot renew --dry-run
~~~

Lưu thêm bản mã hóa ngoài EC2 để phòng mất ổ đĩa. Để kiểm tra phục hồi trên Ubuntu 24.04 chạy PostgreSQL 16, đưa backend/scripts/restore-check.sh lên máy chủ rồi chạy `sudo bash restore-check.sh`. Chọn lúc ít tải, giữ nguyên demo_1.sinhvien và tạm tránh đăng ký, tạo hoặc xóa database. Script chạy dịch vụ backup hiện tại (gồm chính sách dọn bản cũ), kiểm tra gzip và nạp SQL vào cụm tạm với tài khoản hệ điều hành riêng, socket riêng, mạng cách ly, giới hạn 384 MB và 10 phút. Không nhập bản dump vào PostgreSQL đang phục vụ. Chỉ thử với nguồn dữ liệu đáng tin cậy.

Đọc riêng kết quả Source và Raw restore. Nếu sai khác duy nhất là quyền CONNECT vào postgres do PUBLIC, quy trình thu hồi quyền này chỉ trên cụm tạm và kiểm tra lại. Khi có dòng After temporary cluster ACL policy, kết quả đạt áp dụng cho bản sao kèm bước thiết lập quyền bổ sung. File dump đơn lẻ chưa tái tạo đủ quyền. Khi phục hồi thật cần rà soát cả template1, các quyền CONNECT riêng của dịch vụ và mọi tenant trước khi cho phép kết nối.

Dòng `PASS restore drill` yêu cầu khớp danh sách database, số tài khoản, tổng số database và số ACTIVE trong metadata, dữ liệu mẫu demo_1.sinhvien, các quyền đã chọn của clouddb_tenant_16 và kiểm tra API UP. Đây là kiểm tra mẫu. Chưa kiểm tra mọi bảng hay phục hồi sau khi mất toàn bộ EC2. Thư mục tạm được systemd thu hồi sau khi kết thúc. Nếu lỗi, giữ lại bản sao, không nhập vào cụm thật.

Các database được dump lần lượt nên tránh thay đổi cấu trúc trong lúc sao lưu. Nếu cần hoàn tác Nginx, dùng đường dẫn Previous config do script in, sao chép lại vào /etc/nginx/conf.d/clouddb-public.conf, chạy sudo nginx -t rồi sudo systemctl reload nginx. Dừng lịch bằng sudo systemctl disable --now clouddb-backup.timer.

## PostgreSQL trực tiếp qua TLS

Lưu các truy vấn trước khi chạy. Dùng Windows PowerShell tại thư mục gốc sau khi build hai phần. Chạy powershell.exe -ExecutionPolicy Bypass -File .\backend\scripts\deploy-all.ps1. Script dùng địa chỉ IPv4 nguồn của phiên SSH, ghi đè danh sách IP bổ sung mỗi lần chạy. Truyền -ExtraIP 203.0.113.5 nếu cần một IP khác (thay bằng IP thật). Script dành cho Ubuntu PostgreSQL 16/main, yêu cầu backup.service của dự án và chứng chỉ Let's Encrypt hiện có. Dịch vụ PostgreSQL và API sẽ khởi động lại. Cấu hình và JAR trước đó nằm ở đường dẫn Snapshot được in ra. Nếu có lỗi, đóng cổng 5432 trên AWS trước khi kiểm tra. Khôi phục tự động chỉ áp dụng trong giai đoạn thay cấu hình và API, không hoàn tác giới hạn role đã commit hay thay đổi frontend.

Sau PASS TLS và API, thêm TCP 5432 trong Security Group chỉ cho các IP được duyệt /32. Khi đổi mạng phải cập nhật cả danh sách IP trên EC2 và AWS. Không chia sẻ khóa SSH. Cấu hình pgAdmin với tên miền clouddb-b1tu.duckdns.org, database và username của tenant, SSL verify-full và CA tin cậy. Kiểm tra không dùng tunnel, sau đó thử từ IP chưa cấp phép và thử SSL disable (phải bị từ chối). Không dùng tài khoản quản trị để thử trên Internet.

~~~sql
SELECT current_database(), current_user, ssl, version, cipher
FROM pg_stat_ssl WHERE pid = pg_backend_pid();
SELECT rolconnlimit FROM pg_roles WHERE rolname = current_user;
~~~

Kết quả mong đợi là ssl=true, TLS 1.2 trở lên, giới hạn 5 hoặc thấp hơn. Kết nối qua SSH trước đó đã tạo và truy vấn hai dòng trong demo_1. Chủ dự án xác nhận quyền CONNECT và quyền quản trị đúng kỳ vọng. Chủ dự án đã xác nhận thêm bước kết nối trực tiếp.
