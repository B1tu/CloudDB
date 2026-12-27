# CloudDB • PostgreSQL Database as a Service

CloudDB cung cấp database PostgreSQL theo tài khoản. Giao diện React, TypeScript và Vite gọi Spring Boot trên Java 21 qua đường dẫn cùng tên miền `/api`.

- [Website thử nghiệm](https://clouddb-b1tu.duckdns.org)
- [Kiến trúc, kiểm thử và vận hành EC2](backend/docs/OPERATIONS.md)

Các bước SSH bên dưới dành cho môi trường phát triển. Người dùng website truy cập trực tiếp qua HTTPS.

- [Hướng dẫn chủ EC2 triển khai và cấp quyền tunnel](backend/docs/EC2-API.md)
- [Prompt dành cho bạn Frontend](frontend/PROMPT.md)
- [API Backend](backend/BACKEND-HANDOVER.md)
- [API ADMIN](backend/docs/ADMIN.md)

## Chạy thử nhanh trên Windows

Cài Node.js từ 22.22.2, Java 21 và Maven. Dùng chế độ mock để xem giao diện khi chưa có EC2.

```powershell
cd frontend
npm ci
npm run dev:mock
```

## Kiểm thử và build

Từ thư mục gốc, dùng PowerShell trong cửa sổ khác.

```powershell
cd backend
mvn test
cd ../frontend
npm run lint
npm test
$env:VITE_API_BASE_URL = "/api"
npm run build
```

## Kiến trúc

```mermaid
flowchart TD
    A[Trình duyệt] -->|HTTPS| B[Nginx]
    B --> C[React]
    B -->|/api| D[Spring Boot]
    D --> E[(Metadata)]
    D --> F[(Database khách hàng)]
    G[pgAdmin từ IP được duyệt] -->|TLS verify-full| F
```

Người dùng tạo database, lưu thông tin đăng nhập một lần và có thể đặt lại mật khẩu. Quản trị viên xem thống kê và quản lý tài khoản. Các script EC2 dùng cấu hình riêng của dự án. Đọc [hướng dẫn vận hành](backend/docs/OPERATIONS.md) trước khi triển khai hoặc kiểm tra phục hồi.

## Phát triển frontend với API thật

### 1. Lấy mã và tạo nhánh

Cài Git, Node.js LTS hỗ trợ phiên bản Vite của dự án và OpenSSH Client. Nhận lời mời GitHub rồi chạy các lệnh sau trong thư mục muốn lưu project. Thay YOUR_GITHUB bằng tên tài khoản chủ repo.

```powershell
git clone https://github.com/YOUR_GITHUB/CloudDB.git
Set-Location CloudDB
git switch -c feat/frontend
node --version
npm --version
ssh -V
```

### 2. Tạo key riêng lần đầu

Nếu đã tồn tại file clouddb_fe thì giữ key cũ hoặc chọn tên khác, không ghi đè. Đặt passphrase khi được hỏi.

```powershell
New-Item -ItemType Directory -Force "$HOME\.ssh" | Out-Null
ssh-keygen -t ed25519 -f "$HOME\.ssh\clouddb_fe" -C "clouddb-frontend"
Get-Content "$HOME\.ssh\clouddb_fe.pub"
ssh-keygen -lf "$HOME\.ssh\clouddb_fe.pub"
```

Gửi **chỉ file .pub**, fingerprint và IP công cộng của mạng bạn đang dùng cho chủ EC2. Giữ kín file không có đuôi .pub. Trong khi chờ cấp quyền, dùng frontend/PROMPT.md để bắt đầu xây dựng giao diện.

### 3. Mở tunnel mỗi khi làm việc với API

Sau khi chủ EC2 xác nhận API đã UP, thay YOUR_EC2_DNS bằng địa chỉ được cung cấp riêng. Đối chiếu fingerprint host trước khi chấp nhận kết nối đầu tiên.

```powershell
ssh -N -T -o IdentitiesOnly=yes -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -i "$HOME\.ssh\clouddb_fe" -L 127.0.0.1:8080:127.0.0.1:8080 clouddb-fe@YOUR_EC2_DNS
```

Giữ cửa sổ này mở. Không có dấu nhắc shell là bình thường. Nếu 8080 trên máy bạn đang bận, đổi số 8080 đầu tiên sau -L thành 18080 và đổi URL local tương ứng. Cổng đích EC2 vẫn là 8080. Không cần Java, Maven, khóa quản trị EC2, mật khẩu PostgreSQL hay JWT secret để làm giao diện.

### 4. Kiểm tra API và chạy Frontend

Mở PowerShell thứ hai tại gốc repo.

```powershell
Invoke-RestMethod http://127.0.0.1:8080/actuator/health
Set-Location frontend
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
```

Kết quả mong đợi là UP. Chỉ đưa VITE_API_BASE_URL=http://127.0.0.1:8080/api vào .env.local. Nếu chưa có package.json, mở repo trong IDE và dùng toàn bộ PROMPT.md làm yêu cầu cho trợ lý lập trình. Sau khi có package.json, chạy tại frontend/:

```powershell
if (Test-Path package-lock.json) { npm ci } else { npm install }
npm run dev -- --host localhost --port 5173 --strictPort
```

Truy cập http://localhost:5173. Thử đăng ký bằng tài khoản USER riêng, đăng nhập, gọi GET /api/me và GET /api/databases. Dùng dữ liệu thử của chính mình. Không dùng tài khoản ADMIN của chủ dự án. Các API ghi tác động lên EC2 thật. Nếu chưa có quyền ADMIN, dùng mock cho test UI ADMIN và phối hợp chủ dự án kiểm thử tích hợp.

### 5. Gửi thay đổi lên GitHub

Tại gốc repo, sau khi đã chạy build và test:

```powershell
git status --short
git add -- frontend
git diff --cached --name-only
git diff --cached --check
git commit -m "Build CloudDB frontend"
git push -u origin feat/frontend
```

Kiểm tra danh sách trước khi commit. Không đưa .env.local, private key, token, mật khẩu, node_modules hay dist lên GitHub. Tạo Pull Request từ feat/frontend vào main. Để cập nhật nhánh đang làm, commit thay đổi trước rồi chạy git fetch origin và git merge origin/main.

## Khi gặp lỗi

- SSH timeout: kiểm tra EC2 đang chạy, DNS và rule TCP 22 theo IP hiện tại.
- Permission denied (publickey): đối chiếu user clouddb-fe, key riêng và public key đã cài.
- Administratively prohibited: kiểm tra đích tunnel đúng 127.0.0.1:8080, không thay bằng localhost.
- Connection refused: chủ dự án kiểm tra curl health trên EC2 và service clouddb.
- Health UP nhưng trình duyệt báo CORS: kiểm tra origin http://localhost:5173, khởi động lại Vite sau khi đổi .env.local.
- 401: đăng nhập lại và kiểm tra Bearer token. 403: kiểm tra vai trò và trạng thái tài khoản.
