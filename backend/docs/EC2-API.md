# Dành cho chủ EC2 • đưa API lên máy Ubuntu hiện tại

Mục tiêu là chạy một Backend chung cùng máy với PostgreSQL 16. Cách này dùng cho nhóm phát triển, chưa phải website công khai. Không đổi địa chỉ lắng nghe PostgreSQL. Chỉ mở SSH TCP 22 cho IP công cộng /32 của bạn và từng thành viên cần dùng. Không thêm inbound cho 8080, 5432, 5433. Nếu IP thay đổi hãy cập nhật Security Group.

## 1. Kiểm tra trước trên Ubuntu qua SSH

```bash
free -h
df -h /
sudo ss -ltnp | grep -E ':(5432|8080)\b'
sudo pg_lsclusters
java -version
```

Cần PostgreSQL online, cổng 8080 còn trống và đủ RAM cho PostgreSQL cùng JVM. File service mẫu giới hạn heap 384 MiB, JVM còn dùng bộ nhớ ngoài heap. Nếu EC2 thiếu RAM, chưa chạy song song. Kiểm tra /opt/clouddb, /etc/clouddb, tên service và hai tài khoản bên dưới chưa được dùng cho việc khác. Nếu thiếu Java 21 trên Ubuntu 24.04, chạy sudo apt update rồi sudo apt install -y openjdk-21-jre-headless và xác minh /usr/bin/java -version là 21.

## 2. Build và sao chép từ Windows của chủ dự án

Trong PowerShell đã có bốn biến môi trường và tunnel PostgreSQL cổng 5433. Dừng JAR local nếu đang khóa file. Giữ tunnel khi chạy test. Thay đường dẫn key và địa chỉ EC2 bằng giá trị của bạn, dùng đúng username SSH hiện có.

```powershell
Set-Location D:\CloudDB\backend
$env:CLOUDDB_LIVE_TESTS = "true"
mvn clean package
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
$key = 'C:\Keys\YOUR-KEY.pem'
$ec2 = 'ubuntu@YOUR_EC2_DNS'
scp -i $key .\target\backend-0.0.1-SNAPSHOT.jar .\docs\clouddb.service "${ec2}:~/"
```

Chỉ tiếp tục khi build thành công và cả hai file đã được chép. Không chuyển key lên EC2.

## 3. Cài service lần đầu trên Ubuntu

```bash
sudo adduser --system --group --no-create-home clouddb-api
sudo install -d -m 755 /opt/clouddb
sudo install -d -m 700 /etc/clouddb
sudo install -m 644 ~/backend-0.0.1-SNAPSHOT.jar /opt/clouddb/app.jar
sudo install -m 644 ~/clouddb.service /etc/systemd/system/clouddb.service
sudo touch /etc/clouddb/api.env
sudo chmod 600 /etc/clouddb/api.env
sudoedit /etc/clouddb/api.env
```

Điền cấu hình dưới đây tại máy chủ. Thay các giá trị REPLACE bằng bí mật hiện dùng. Không đưa file api.env vào Git. Dùng biến môi trường của Spring để ghi đè URL management, tránh sửa application.properties trong repo. Trên EC2 cả hai URL đều dùng 5432.

```ini
SERVER_ADDRESS=127.0.0.1
SERVER_PORT=8080
SPRING_DATASOURCE_URL=jdbc:postgresql://127.0.0.1:5432/clouddb_management
SPRING_DATASOURCE_USERNAME=clouddb_app
CLOUDDB_DB_PASSWORD='REPLACE_MANAGEMENT_PASSWORD'
CLOUDDB_PROVISION_DB_URL=jdbc:postgresql://127.0.0.1:5432/postgres
CLOUDDB_PROVISION_DB_USERNAME=clouddb_provisioner
CLOUDDB_PROVISION_DB_PASSWORD='REPLACE_PROVISION_PASSWORD'
CLOUDDB_JWT_SECRET='REPLACE_EXISTING_BASE64_SECRET'
CLOUDDB_CORS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
APP_DATABASE_MAX_PER_USER=3
```

Dấu nháy đơn dùng cho giá trị không chứa nháy đơn. Nếu có ký tự nháy đơn, dùng cú pháp EnvironmentFile của systemd phù hợp. JWT secret phải là Base64 hợp lệ giải mã được ít nhất 32 byte. Không chia sẻ secret này với frontend.

```bash
sudo systemd-analyze verify /etc/systemd/system/clouddb.service
sudo systemctl daemon-reload
sudo systemctl enable --now clouddb
sudo systemctl status clouddb --no-pager
curl -fsS http://127.0.0.1:8080/actuator/health
sudo ss -ltnp | grep ':8080'
```

Đợi Spring khởi động rồi chạy lại curl nếu cần. Đạt khi health UP và API chỉ nghe 127.0.0.1:8080. Nếu lỗi xem sudo journalctl -u clouddb -n 60 --no-pager tại máy chủ, ẩn thông tin nhạy cảm trước khi chia sẻ. Không chạy smoke test ghi dữ liệu trên server chung khi nhóm đang demo.

## 4. Cấp SSH tunnel cho nhóm phát triển frontend

Nhận duy nhất dòng public key .pub do bạn ấy tạo theo README ở gốc repo. Xác thực fingerprint với bạn ấy. Lần đầu trên EC2 tạo user riêng không sudo và chỉ cho phép chuyển tiếp API. Ví dụ một thành viên, không dùng chung tài khoản ubuntu.

```bash
sudo adduser --disabled-password --gecos "" clouddb-fe
sudo install -d -m 700 -o clouddb-fe -g clouddb-fe /home/clouddb-fe/.ssh
sudoedit /home/clouddb-fe/.ssh/authorized_keys
```

Dán một dòng bên dưới, thay đoạn bắt đầu từ ssh-ed25519 bằng toàn bộ dòng public key thật.

```text
restrict,port-forwarding,permitopen="127.0.0.1:8080",command="/bin/false" ssh-ed25519 REPLACE_WITH_PUBLIC_KEY
```

```bash
sudo chown clouddb-fe:clouddb-fe /home/clouddb-fe/.ssh/authorized_keys
sudo chmod 600 /home/clouddb-fe/.ssh/authorized_keys
sudo ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub
```

Gửi fingerprint host và DNS EC2 riêng cho bạn ấy. Để chặn cả reverse forwarding và socket forwarding, giữ phiên SSH quản trị đang mở, sao lưu cấu hình và thêm khối sau **ở cuối** /etc/ssh/sshd_config bằng sudoedit. Không thay khối toàn cục, không lặp nếu đã có Match cho user này.

```bash
sudo cp -n /etc/ssh/sshd_config /etc/ssh/sshd_config.before-clouddb-fe
sudoedit /etc/ssh/sshd_config
```

```text
Match User clouddb-fe
    AuthenticationMethods publickey
    AllowTcpForwarding local
    PermitOpen 127.0.0.1:8080
    AllowStreamLocalForwarding no
    MaxSessions 0
    PermitTTY no
    AllowAgentForwarding no
    X11Forwarding no
```

```bash
sudo sshd -t
sudo sshd -T -C user=clouddb-fe,host=localhost,addr=127.0.0.1 | grep -E '^(maxsessions|allowtcpforwarding|permitopen|allowstreamlocalforwarding|authenticationmethods) '
```

Chỉ khi kiểm tra không báo lỗi và cấu hình hiệu lực đúng như trên, chạy sudo systemctl reload ssh. Thử mở phiên quản trị thứ hai trước khi đóng phiên ban đầu. Nếu cấu hình sai, sửa lại trong phiên cũ, kiểm tra sudo sshd -t trước khi reload. Chỉ thêm IP bạn ấy vào inbound SSH sau khi hoàn thành giới hạn này. Khi hết dự án, thu hồi public key và rule IP tương ứng.

## 5. Cập nhật các lần sau

Chủ dự án tự review code trước khi build. Sao chép JAR mới như bước 2. Trên EC2 lưu bản cũ, cài bản mới rồi restart, kiểm tra health. Không ghi đè file đang chạy tại chỗ.

```bash
sudo cp /opt/clouddb/app.jar /opt/clouddb/previous.jar
sudo install -m 644 ~/backend-0.0.1-SNAPSHOT.jar /opt/clouddb/next.jar
sudo mv /opt/clouddb/next.jar /opt/clouddb/app.jar
sudo systemctl restart clouddb
```

Nếu health không lên, xem log. Có thể khôi phục bằng sudo mv /opt/clouddb/previous.jar /opt/clouddb/app.jar rồi sudo systemctl restart clouddb nếu schema vẫn tương thích. Git push không tự deploy.
