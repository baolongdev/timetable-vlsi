# Đặc tả rule engine giờ giảng (đề xuất nghiên cứu)

## Trạng thái

Đây là đặc tả suy luận từ ba kỳ dữ liệu, chưa được phê duyệt là quy chế. Cần đối chiếu văn bản chính thức và người phụ trách KLGD trước khi bật tính KPI cho người dùng. Không dùng cột tổng/giờ thành phần lịch sử làm đầu vào dự đoán.

## Nguyên tắc API tính

`assigned_periods` là số tiết thực sự được tính cho giảng viên ở block thành phần tương ứng. Khi import các workbook lịch sử, lấy nó từ cột “Số tiết” riêng của block: kỳ 251 R/W/AB/AG/AL; kỳ 252 O/T/Y/AD/AI; kỳ 261 P/U/Z/AE/AJ cho LT/BT/TN/BTL/ĐA. Không lấy cột “Tổng số tiết” trên dòng làm T của từng rule. Với hướng dẫn/luận văn/luận án/hội đồng, dùng rule riêng theo mã và vai trò; một số công thức dùng học viên, tín chỉ hoặc hệ số thay vì số tiết lớp.

Input chuẩn đề xuất:

```json
{
  "semester": "261",
  "course_code": "CO1023",
  "class_code": "CC03",
  "student_count": 74,
  "program_type": "undergraduate",
  "teaching_language": "english",
  "components": [{ "type": "LT", "total_periods": 30, "assigned_periods": 30 }]
}
```

Output giữ cả số chưa làm tròn lẫn giá trị trình bày:

```json
{
  "basic_hours": 45,
  "large_class_hours": 6.375,
  "productivity_hours": 0,
  "estimated_kpi_hours_raw": 51.375,
  "estimated_kpi_hours": 51.38,
  "assigned_periods": 30,
  "conversion_ratio": 1.7125,
  "rule_version": "261-inferred-v1",
  "calculation_status": "estimated",
  "warnings": ["Rule được suy luận từ dữ liệu lịch sử; cần xác nhận quy chế"],
  "explanation": "30 × 1.5 + 30 × (74 - 40) / 160"
}
```

Mỗi thành phần tính riêng rồi cộng. Nếu `assigned_periods` là số tiết đã được chia cho giảng viên thì không nhân share lần nữa. Nếu chỉ có tổng tiết và share, engine mới nhân share; lưu rõ cơ sở đã dùng. Số tiết lịch/thời khóa biểu, số tiết của từng block KLGD, tổng số tiết của giảng viên và KPI quy đổi là các đại lượng khác nhau. Không tự chuyển tiết thành giờ đồng hồ.

## Rule ứng viên

| Loại | G_CB | G_LD | G_NS | Tin cậy/giới hạn |
|---|---|---|---|---|
| LT | `T × K` | `T × max(0,min(N,120)-40)/160` | `T × max(0,N-120)/120` | G_LD/G_NS cao; K phải tra bảng theo kỳ, language, program; không suy từ CC |
| BT | `T/2` | `T × max(0,min(N,120)-40)/320` | `T × max(0,N-120)/240` | Khớp mẫu nhỏ/vừa; trung bình-cao |
| TN | `T/2` | `T × max(0,min(N,40)-15)/100` | `T × max(0,N-40)/1200` | Cao trên mẫu hiện có; phân loại loại TN đặc thù trước khi áp dụng |
| BTL | `T × min(N,60)/180` | `T × max(0,min(N,90)-60)/180` | `T × max(0,N-90)/180` | Cao ở 252/261; kỳ 251 có biến thể lớn |
| ĐA | `T × min(N,20)/60` | `T × max(0,min(N,30)-20)/60` | `T × max(0,N-30)/90` | Khớp 261; có ngoại lệ 251/252; cần version theo kỳ |
| Hướng dẫn/luận văn/luận án | hệ số theo course, role, kỳ, student count | theo rule riêng | theo rule riêng | Không có công thức chung đủ tin cậy; bắt buộc bảng rate có provenance |

Trong giai đoạn chưa xác nhận quy chế, rule engine nên hỗ trợ `unsupported`/`needs_review`, không tự chọn công thức khác khi thiếu định danh hoặc version.

## Cấu hình thay vì hằng số rải rác

Rule version chứa tối thiểu: `id`, `semester_from/to`, `effective_date`, `component_type`, `course_code_pattern` (nếu có), `program_type`, `language`, ngưỡng, hệ số, phương thức làm tròn, nguồn/quyết định, trạng thái phê duyệt. Rule hướng dẫn nên dùng bảng mã học phần và loại vai trò (chính/đồng hướng dẫn/phản biện/hội đồng), hệ số, giới hạn, tỷ lệ phân chia.

Thiết lập không có giá trị mặc định mơ hồ. Mọi rule cần ghi nguồn: `official_policy`, `workbook_header`, `historical_inference`, hoặc `manual_override`. Rule suy luận phải đánh dấu `estimated` và hiện cảnh báo.

## Trạng thái tính toán

- `estimated`: đủ đầu vào và có rule áp dụng nhưng rule chưa được xác nhận chính thức.
- `confirmed`: rule đã được người có thẩm quyền phê duyệt và phiên bản xác định theo học kỳ.
- `needs_input`: thiếu sĩ số, số tiết, loại thành phần, ngôn ngữ/chương trình bắt buộc hoặc giảng viên/share.
- `unsupported`: chưa có rule cho tổ hợp loại/kỳ/học phần.
- `manual_adjustment`: có điều chỉnh được lưu riêng, kèm người/ghi chú/lý do; không ghi đè kết quả rule.

Không dùng 0 cho trường chưa biết. Luôn trả `warnings` và chi tiết từng thành phần. Cách làm tròn chưa chốt bởi dữ liệu: lưu raw precision; chỉ làm tròn ở UI hoặc nơi quy chế yêu cầu. Không cộng các cột đã làm tròn khi có thể cộng raw values.
