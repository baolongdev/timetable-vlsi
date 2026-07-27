# VLSI Timetable

Thời khóa biểu học kỳ Tổ VLSI — Kỹ thuật Máy tính. Minimal black & white, built with **Next.js**, **TypeScript**, **Tailwind CSS**, and **shadcn/ui**.

## Stack

- Next.js (App Router) + React 19
- TypeScript (strict)
- Tailwind CSS v4
- shadcn/ui (base-nova) + Base UI
- MongoDB — đồng bộ khoa / phân công / giảng viên giữa các máy
- Lucide React, GSAP

## Run

```bash
npm install
cp .env.example .env    # điền MONGODB_URI + DEPT_POLICY_PASSWORD
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000). Không có `MONGODB_URI` thì
app vẫn chạy được ở chế độ cục bộ (`localStorage`), chỉ không đồng bộ.

## Biến môi trường

| Biến                   | Bắt buộc | Ý nghĩa                                     |
| ---------------------- | -------- | ------------------------------------------- |
| `MONGODB_URI`          | để sync  | Chuỗi kết nối Atlas. Thiếu → chạy cục bộ    |
| `MONGODB_DB`           | không    | Tên database (mặc định `timetable-vlsi`)    |
| `DEPT_POLICY_PASSWORD` | để ghi   | Mật khẩu quản trị cho **mọi** thao tác ghi  |
| `PRESENCE_IP_SALT`     | không    | Salt hash IP cho presence                   |
| `NEXT_PUBLIC_SITE_URL` | không    | URL production, dùng cho metadata / sitemap |

## Phân quyền ghi

Mọi endpoint thay đổi dữ liệu (`PUT/POST /api/data/departments`,
`DELETE /api/data/departments/[id]`, `PATCH .../assign`,
`PUT /api/data/lecturers`) đều yêu cầu header `x-policy-password` khớp
`DEPT_POLICY_PASSWORD`.

- **Fail closed**: chưa set biến môi trường → server từ chối mọi request ghi.
  Không có mật khẩu mặc định.
- Client không hỏi mật khẩu trước. Khi người dùng thực sự sửa dữ liệu và
  server trả 401, một dialog mở khóa hiện lên, mật khẩu được nhớ trong
  `sessionStorage` và request được thử lại. Mỗi phiên chỉ hỏi một lần.
- `/api/data/policy` giới hạn 8 lần thử / 5 phút / IP.

## Đồng bộ MongoDB

Đồng bộ **departments** (Excel import + phân công) và **lecturers** qua
`/api/data/*`.

- Một vòng poll duy nhất cho cả app (`lib/sync/sync-engine.ts`): kéo
  `/api/data` khi mở trang / focus / mỗi 30s (giãn dần tới 120s nếu không có
  thay đổi), rồi phân phối cho từng store.
- Ghi cục bộ trước, đẩy lên server sau (debounce 400ms). Hợp nhất theo
  last-write-wins dựa trên `departmentsAt` / `lecturersAt` riêng từng loại.
- Tab ẩn thì dừng poll và dừng heartbeat presence.

**Vercel:** Project Settings → Environment Variables → `MONGODB_URI`,
`MONGODB_DB`, `DEPT_POLICY_PASSWORD`.

## Structure

```
app/                       # Pages: /timetable, /courses, /lecturers, /councils + /api
components/councils/       # Lịch hội đồng bảo vệ: tổng quan + theo cán bộ
components/timetable/      # Grid, lane layout, cards, dialogs, toolbar
components/courses/        # Courses table + sections/form dialogs
components/lecturers/      # Lecturers table + form dialogs
components/import/         # Upload Excel + sheet picker (kèm chẩn đoán)
data/                      # timetable-constants (DAYS/PERIODS), lecturers seed
hooks/                     # use-is-mounted
lib/                       # stores, sync engine, conflicts, mongo, guards
lib/sync/                  # createSyncStore + sync engine dùng chung
lib/import/                # column-map (đọc cột theo tên header) + fixture
lib/mongo-mappers.ts       # domain <-> document, hàm thuần nên test được
types/                     # Models (+ exact.ts: tiện ích Exact<T>)
```

Quy ước: module chỉ chạy phía server (`mongo`, `dept-policy`, `api-guard`,
`rate-limit`) đều `import "server-only"` — lỡ import từ client component sẽ
lỗi ngay lúc build thay vì rò biến môi trường vào bundle.

## Mở rộng ở đâu

Mỗi việc dưới đây đã có sẵn một chỗ để sửa. Nếu phải sửa nhiều hơn số file
ghi ở đây thì tức là seam bị bỏ qua.

| Muốn thêm                                         | Sửa ở                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Một thuộc tính phân công (ghi chú, phòng ghi đè…) | `types/import.ts`: thêm field vào `Assignment` **và** vào `ASSIGNMENT_FIELDS`. Route `PATCH .../assign` lặp theo danh sách đó nên không cần sửa.                                                                                                                                                                                                                  |
| Cột mới / đổi tên cột trong file Excel            | Thêm một alias vào bảng alias của loại file đó: `COLUMN_ALIASES` (file phân công) hoặc `COUNCIL_ALIASES` (lịch hội đồng). Đổi thứ tự cột không cần sửa gì.                                                                                                                                                                                                        |
| Hỗ trợ MỘT LOẠI file Excel khác                   | Khai một `ColumnSchema` mới rồi dùng `findHeaderRowWith` / `cellAt` của `lib/import/column-map.ts` — xem `lib/parse-council-xlsx.ts` làm mẫu. Không phải viết lại phần dò header.                                                                                                                                                                                 |
| Một luật trùng lịch hội đồng                      | `lib/council-conflicts.ts`. Vai nào bắt buộc có mặt khai ở `BINDING_COUNCIL_ROLES` (`types/council.ts`) — GVHD cố tình đứng ngoài.                                                                                                                                                                                                                                |
| Một field mới cho `Department` / `Lecturer`       | Thêm vào type, rồi bù giá trị mặc định trong hàm `normalize*` của store tương ứng (`normalizeDepartments` / `normalizeLecturers`) — `normalize` chạy cho cả dữ liệu localStorage lẫn dữ liệu từ server. Mapper trong `lib/mongo-mappers.ts` **không** thể quên field nữa: chúng khai trả về `Exact<T>` nên thiếu một khoá, kể cả khoá optional, là lỗi biên dịch. |
| Một entity đồng bộ mới (vd. `rooms`)              | Viết một file store dùng `createSyncStore({ key, label, … })`, thêm field vào `SyncSnapshot` (`lib/sync-client.ts`) và trả nó ở `app/api/data/route.ts`. Không phải đụng `create-sync-store.ts` hay `app-toast.ts`.                                                                                                                                               |
| Quy đổi ngày trong tuần                           | `lib/section-day.ts` — quy ước Excel 2–8 ↔ lưới 1–7 nằm gọn ở một chỗ.                                                                                                                                                                                                                                                                                            |
| Số tuần của học kỳ                                | `SEMESTER_WEEK_COUNT` trong `data/timetable-constants.ts`.                                                                                                                                                                                                                                                                                                        |
| So sánh tên người tiếng Việt                      | `lib/vi-text.ts` (`teacherKey`) — dùng ở mọi nơi join theo tên. Không so chuỗi thô.                                                                                                                                                                                                                                                                               |

Trước khi sửa các module thuần trong `lib/`, chạy `npm test`: hành vi tinh vi
của chúng đã được pin (đặc biệt `parseWeeksToSet` phải **fail open** — trả về
mọi tuần khi không đọc được nhãn; nếu đảo thành fail-closed thì xung đột biến
mất trong im lặng).

`lib/import/__fixtures__/` chứa golden fixture cho cả hai loại file
(`assignment-sample.xlsx`, `council-sample.xlsx`), mỗi cái đều có biến thể
**chèn thêm cột / xáo thứ tự cột** để chống hồi quy lệch cột, và các dòng cố
tình sai để pin phần báo lỗi nhập liệu.

Hai cái bẫy đã được pin bằng test, đừng gỡ:

- **Ngày/giờ Excel phải quy đổi thuần UTC** (`lib/excel-date.ts`). Đọc bằng
  `cellDates: true` rồi `toISOString()` sẽ lùi một ngày ở múi giờ Việt Nam —
  toàn bộ lịch bảo vệ hiện sớm một hôm.
- **Ô dữ liệu phải giữ ký tự xuống dòng** (`normalizeCellText`). Ô «Tập thể
  hướng dẫn» và «Sinh viên thực hiện» chứa danh sách phân tách bằng `\n`; gộp
  `\n` thành khoảng trắng làm mất mọi phần tử sau phần tử đầu.

## Features

- Week grid (Thứ 2–CN × tiết 1–16), sticky day header & period column
- Import phân công từ file Excel (.xlsx), chọn sheet theo khoa/tổ
- Nhóm lớp trùng giờ xếp cạnh nhau (lane có bề rộng bằng nhau)
- Phát hiện trùng lịch: cùng CB giảng dạy hoặc cùng phòng, có giao tuần học
- Màu riêng cho từng giảng viên, dùng chung trên mọi trang
- Tìm kiếm + lọc realtime (môn / giảng viên / phòng), xuất CSV / PNG / PDF
- Presence: xem ai đang mở trang (TTL index, heartbeat 30s)
- Dark/light theme (nút hoặc `D`), help dialog (`H`), focus tìm kiếm (`Ctrl+K`)
- SEO: Open Graph image, sitemap, robots, manifest, metadata từng trang

## Scripts

| Command              | Description                          |
| -------------------- | ------------------------------------ |
| `npm run dev`        | Dev server                           |
| `npm run build`      | Production build                     |
| `npm run start`      | Start production server              |
| `npm run typecheck`  | TypeScript check                     |
| `npm run lint`       | ESLint                               |
| `npm test`           | Vitest (hàm thuần: parser, xung đột) |
| `npm run test:watch` | Vitest watch mode                    |
| `npm run ci`         | typecheck + lint + test — cổng gác   |
| `npm run format`     | Prettier                             |

`.github/workflows/ci.yml` chạy `npm run ci` rồi `npm run build` trên mọi
push và pull request.

## Deploy (Vercel)

1. Push to GitHub, import repo on Vercel
2. Thêm `MONGODB_URI`, `DEPT_POLICY_PASSWORD` (và tùy chọn `MONGODB_DB`)
3. Set `NEXT_PUBLIC_SITE_URL` to the production URL
