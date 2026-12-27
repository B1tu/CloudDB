# CloudDB Frontend

Giao diện web của CloudDB, dịch vụ cấp phát database PostgreSQL. Dùng React, Vite, TypeScript và Tailwind CSS.

## Cài đặt

Cần Node.js 22.22.2 trở lên (khuyến nghị bản LTS mới nhất).

```powershell
npm ci
```

## Chạy với dữ liệu mock

Không cần backend hay SSH tunnel. Chế độ này không bao giờ gọi API thật.

```powershell
npm run dev:mock
```

Mở http://localhost:5173. Mật khẩu chung của các tài khoản mẫu là `matkhau123`.

| Email | Dùng để xem |
|---|---|
| `an@example.com` | USER có database ở đủ 7 trạng thái |
| `trong@example.com` | USER chưa có database |
| `binh@example.com` | Tài khoản bị khóa |
| `admin@example.com` | ADMIN |

Dữ liệu mock trở về ban đầu khi tải lại trang. Vite chỉ cho mở một dev server cho mỗi dự án, nên hãy dừng `npm run dev` trước.

## Chạy với API thật

1. Mở SSH tunnel theo [README ở gốc repo](../README.md).
2. Tạo cấu hình: `Copy-Item .env.example .env.local`
3. Chạy `npm run dev` rồi mở **http://localhost:5173**. Không dùng `127.0.0.1:5173`, vì CORS mặc định của backend chỉ cho phép `localhost`.

Tạo, đặt lại mật khẩu, xóa database và khóa tài khoản đều tác động lên tài nguyên thật. Chỉ dùng tài khoản và database thử của bạn.

| Biến | Ý nghĩa |
|---|---|
| `VITE_API_BASE_URL` | Địa chỉ API, đã gồm `/api`. Mặc định `http://127.0.0.1:8080/api`. Khi deploy cùng origin có thể đặt `/api` |

Mọi biến `VITE_*` đều lộ ra trình duyệt, không đặt secret vào đây.

## Kiểm tra

```powershell
npm run lint
npm test
npm run build
```

## Cấu trúc

| Thư mục | Nội dung |
|---|---|
| `src/api` | Gọi API và chuẩn hóa lỗi |
| `src/auth` | Phiên đăng nhập, phân quyền route |
| `src/components`, `src/layouts`, `src/pages` | Giao diện |
| `src/hooks`, `src/lib` | Logic dùng chung, quy tắc kiểm tra dữ liệu, trạng thái database |
| `src/types` | Kiểu dữ liệu khớp với DTO của backend |
| `src/test` | Backend mock và test theo luồng |

## Cần biết

- Token chỉ nằm trong bộ nhớ. Tải lại trang thì phải đăng nhập lại.
- Mật khẩu PostgreSQL chỉ hiện một lần sau khi tạo hoặc đặt lại, không được lưu ở đâu trong frontend.
- Thao tác ghi không tự gửi lại. Khi mất phản hồi, giao diện tải lại dữ liệu để đối chiếu.
- `/actuator/health` không bật CORS ở backend nên đi qua proxy của Vite khi phát triển. Khi deploy khác origin với API, giao diện ẩn trạng thái máy chủ.
- Khi deploy, máy chủ web cần trả `index.html` cho mọi đường dẫn không phải file, và `CLOUDDB_CORS_ORIGINS` của backend cần có origin của frontend.

## Vấn đề ở backend

Lỗi nội bộ chưa được bắt (ví dụ mất kết nối DB quản lý) bị Spring Security trả thành 401 "Chưa xác thực." thay vì 500/503, vì `SecurityConfig` không cho phép ERROR dispatch. Frontend kiểm tra `/actuator/health` trước khi kết thúc phiên để không đăng xuất nhầm. Khi deploy khác origin với API thì không gọi được health, nên người dùng vẫn có thể bị đăng xuất nhầm cho tới khi backend được sửa.

## API còn thiếu

- Hạn mức database cho USER: hiện chỉ biết khi nhận lỗi 409.
- Host và cổng PostgreSQL hiện được cấu hình trong giao diện. API chưa trả về các giá trị này.
- Refresh token và đăng xuất phía máy chủ: đăng xuất chỉ xóa phiên trong trình duyệt.
- Dữ liệu theo thời gian: chưa thể vẽ biểu đồ lịch sử.

## Tình trạng kiểm thử

Bộ kiểm thử tự động sử dụng API mô phỏng. Nhóm đã kiểm thử thủ công trên EC2 và ghi nhận kết quả trong [tài liệu vận hành](../backend/docs/OPERATIONS.md).
