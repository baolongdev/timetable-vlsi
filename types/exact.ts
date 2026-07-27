/**
 * Buộc một object literal phải liệt kê ĐỦ mọi khoá của `T`, kể cả khoá optional.
 *
 * Vì sao cần: các mapper domain ↔ document được viết tay và trả về object
 * literal. Với một field optional, TypeScript CHO PHÉP bỏ qua nó — nên một
 * mapper quên copy field vẫn biên dịch sạch.
 *
 * Đây không phải rủi ro lý thuyết. Commit `2e7a6ac` đúng là chuyện đó:
 * `Lecturer.departmentId` khi ấy khai báo `departmentId?: string`, nên
 * `lecturerToDoc()` quên copy nó mà `tsc` không hé một lời. Hậu quả dây
 * chuyền: push lên Mongo bị lược field → vòng poll kéo bản đã mất field về →
 * hợp nhất last-write-wins ghi đè state local → dữ liệu bay trên MỌI máy.
 *
 * `Required<T>` biến mọi khoá optional thành bắt buộc nên thiếu khoá là lỗi
 * biên dịch. Kiểu giá trị vẫn giữ nguyên `T[K]` (vẫn còn `undefined` nếu `T`
 * cho phép), nên gán `undefined` một cách TƯỜNG MINH vẫn hợp lệ — chỉ là
 * không được im lặng bỏ sót.
 *
 * ```ts
 * type L = { id: string; note?: string }
 * const bad: L = { id: "1" }          // OK — đây chính là cái bẫy
 * const good: Exact<L> = { id: "1" }  // Lỗi: thiếu 'note'
 * ```
 */
export type Exact<T> = { [K in keyof Required<T>]: T[K] }
