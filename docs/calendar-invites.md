# Gửi lịch dạy cho giảng viên (lời mời Google Calendar / Outlook)

Trang **Thời khóa biểu** của một khoa / tổ → **Xuất** → **Gửi lịch cho giảng viên**.

## Hai kiểu gửi

- **1 email thời khóa biểu** (mặc định): mỗi giảng viên nhận một email có bảng TKB cả học kỳ (sắp theo thứ, tiết), hai nút **Thêm vào Google Calendar** và **Tải file .ics**, kèm file `.ics` đính kèm.
  - *Thêm vào Google Calendar* = đăng ký lịch theo link (`webcal://…/api/calendar/ics`). Google tải lại vài giờ một lần nên lịch **tự cập nhật** khi đổi phân công / phòng, kể cả khi bị gỡ khỏi nhóm lớp.
  - *Tải file .ics* / file đính kèm = nhập một lần (Google Calendar → Cài đặt → Nhập và xuất → Nhập; Outlook / iPhone mở file là thêm).
  - Link được ký HMAC bằng `CALENDAR_LINK_SECRET` — không đoán được link của người khác; đổi khóa thì mọi link cũ hết hiệu lực. Thiếu khóa thì email không có nút, chỉ có file đính kèm.
- **Lời mời từng buổi**: như phần dưới — mỗi nhóm lớp một email có nút Có / Không.

## Cách hoạt động (lời mời từng buổi)

- Mỗi buổi dạy (một dòng nhóm lớp: môn + nhóm + thứ + tiết) được gửi thành **một email lời mời lịch** chuẩn iCalendar (`METHOD:REQUEST`).
- Gmail và Outlook hiện nút **Có / Không / Có thể** ngay trong email. Bấm **Có** là buổi dạy vào lịch. Gmail thường tự thêm lời mời vào lịch ở trạng thái "chưa trả lời" ngay khi nhận mail.
- Sự kiện lặp hằng tuần từ tuần đầu tới tuần cuối và **bỏ các tuần nghỉ** theo lịch tuần trong file Excel (`RRULE` + `EXDATE`). Múi giờ là `Asia/Ho_Chi_Minh`.
- Giờ học theo quy ước của lưới thời khóa biểu trong app: tiết *p* bắt đầu lúc (*p*+5):00, mỗi tiết 1 giờ.
- **Gửi lại = cập nhật.** UID của mỗi buổi cố định theo khoa + môn + nhóm + thứ + tiết + MSCB, còn `SEQUENCE` tăng theo thời gian. Khi đổi phòng hay lịch tuần rồi gửi lại, lịch của giảng viên được cập nhật chứ không sinh bản trùng.
- Không cấu hình mail vẫn dùng được nút **tải .ics** cho từng người. Đó là file `METHOD:PUBLISH`, nhập thủ công vào Google Calendar (Cài đặt → Nhập).

Mã nguồn: `lib/calendar-ics.ts` (dựng iCalendar), `lib/lecturer-calendar.ts` (gom buổi dạy theo giảng viên), `lib/mailer.ts` (SMTP), `app/api/calendar/invite/route.ts`, `components/timetable/calendar-invite-dialog.tsx`.

## Trước khi gửi

1. **Email giảng viên**: điền ở trang **Giảng viên**. Người chưa có email không chọn được.
2. **Thứ Hai của tuần 1**: mặc định 11/01/2027 (HK262 khai giảng theo lịch học vụ 2026–2027 của trường), đặt ở `SEMESTER_START_DATE` trong `data/timetable-constants.ts` hoặc biến `NEXT_PUBLIC_SEMESTER_START`. Có thể đổi trong dialog; mỗi trình duyệt nhớ giá trị riêng.
3. **Cấu hình SMTP** trên Vercel (bên dưới).

## Cấu hình gửi mail (biến môi trường trên Vercel)

| Biến | Ý nghĩa |
|---|---|
| `SMTP_HOST` | máy chủ SMTP |
| `SMTP_PORT` | `465` (TLS) hoặc `587` (STARTTLS), mặc định 465 |
| `SMTP_USER` | tài khoản SMTP |
| `SMTP_PASS` | mật khẩu SMTP / mật khẩu ứng dụng |
| `MAIL_FROM` | địa chỉ gửi đi, đồng thời là người tổ chức (ORGANIZER) của lời mời; mặc định = `SMTP_USER` |
| `MAIL_FROM_NAME` | tên hiển thị, mặc định "Giáo vụ — Timetable VLSI" |

Sau khi thêm hoặc sửa biến, phải **Redeploy** trên Vercel thì biến mới có hiệu lực.

### Gmail (nhanh nhất, không cần tên miền)

1. Tài khoản Google bật **Xác minh 2 bước**.
2. Vào <https://myaccount.google.com/apppasswords>, tạo **mật khẩu ứng dụng** (16 ký tự).
3. Đặt `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=465`, `SMTP_USER=<gmail>`, `SMTP_PASS=<mật khẩu ứng dụng>`.

Giới hạn khoảng 500 email/ngày. Một khoa cỡ KTMT hiện có 134 buổi, tức 134 email.

### Resend / Brevo / dịch vụ khác

Cần **tên miền riêng** đã xác thực DNS (SPF/DKIM) để gửi tới địa chỉ bất kỳ. Tên miền `*.vercel.app` không xác thực được.

- Resend: `SMTP_HOST=smtp.resend.com`, `SMTP_PORT=465`, `SMTP_USER=resend`, `SMTP_PASS=<API key>`.
- Brevo: `SMTP_HOST=smtp-relay.brevo.com`, `SMTP_PORT=587`, lấy login / SMTP key trong trang Brevo.

### Cloudflare

*Cloudflare Email Routing* chỉ **nhận và chuyển tiếp** mail tới tên miền của bạn, không gửi được tới địa chỉ bất kỳ. Dịch vụ gửi mail của Cloudflare cũng yêu cầu tên miền đặt DNS ở Cloudflare. Nếu Khoa có tên miền như vậy, cấu hình qua SMTP của dịch vụ đó theo cùng các biến trên.

## Bảo vệ

- Route chỉ nhận **khoa + giảng viên**. Địa chỉ email luôn lấy từ cơ sở dữ liệu, nên route không thể bị dùng để gửi mail tới địa chỉ tùy ý.
- Giới hạn 40 lượt gửi (mỗi lượt = một giảng viên) mỗi IP mỗi 10 phút, cộng với giới hạn ghi chung của API.
- App hiện không có đăng nhập. Ai mở được trang đều bấm gửi được, nhưng chỉ tới email giảng viên đã lưu.

## Chưa làm

- **Hủy lịch khi đổi phân công**: người cũ vẫn giữ sự kiện cũ. Cần gửi `METHOD:CANCEL` cho người bị gỡ.
- **Theo dõi ai đã bấm Có**: phản hồi (`METHOD:REPLY`) đi về hộp thư `MAIL_FROM`. Muốn hiện trạng thái trong app thì cần một hộp thư nhận và xử lý tự động, ví dụ Cloudflare Email Routing + Worker trên tên miền riêng.
