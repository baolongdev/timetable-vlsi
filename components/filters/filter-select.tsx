"use client"

import * as React from "react"
import { X } from "lucide-react"

import {
  Select,
  SelectContent,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { cn } from "@/lib/utils"

/**
 * Select kèm nút xoá lựa chọn.
 *
 * Trước đây nút xoá chỉ tồn tại dưới dạng đoạn JSX chép tay trong
 * `lecturer-form-dialog.tsx` — nhân đôi ngay trong cùng một file, và không
 * trang nào khác có. Hệ quả: cùng một cử chỉ "bỏ chọn" mà chỗ làm được, chỗ
 * không, người dùng phải đoán.
 *
 * `resetValue` là giá trị coi như "chưa chọn": trên các trang lọc thường là
 * `"all"`, trong form thường là chuỗi rỗng. Nút X chỉ hiện khi giá trị hiện
 * tại khác nó, và `pr-8` cũng chỉ thêm khi đó — nếu để cố định thì mũi tên
 * của select bị đẩy lệch ngay cả lúc không có nút X.
 */
export type FilterSelectProps = {
  value: string
  onValueChange: (value: string) => void
  /** Giá trị đại diện cho "chưa chọn / tất cả" */
  resetValue: string
  /** Dữ liệu cho Base UI Select (dùng để hiển thị nhãn khi đóng) */
  items: { label: string; value: string }[]
  placeholder?: string
  /** Nhãn trợ năng cho nút xoá, vd. "Bỏ lọc theo giảng viên" */
  clearLabel?: string
  /** Nội dung `SelectContent` — các `SelectItem` / `SelectGroup` */
  children: React.ReactNode
  className?: string
  triggerClassName?: string
  contentClassName?: string
  /** Truyền thẳng xuống SelectContent */
  alignItemWithTrigger?: boolean
}

export function FilterSelect({
  value,
  onValueChange,
  resetValue,
  items,
  placeholder,
  clearLabel = "Bỏ chọn",
  children,
  className,
  triggerClassName,
  contentClassName,
  alignItemWithTrigger = false,
}: FilterSelectProps) {
  const canClear = value !== resetValue

  return (
    <div className={cn("relative w-full min-w-0", className)}>
      <Select
        value={value}
        onValueChange={(next) => {
          // Base UI trả null khi bỏ chọn — quy về giá trị reset
          onValueChange((next as string | null) ?? resetValue)
        }}
        items={items}
      >
        <SelectTrigger
          className={cn(
            "h-10 w-full rounded-xl",
            canClear && "pr-8",
            triggerClassName
          )}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent
          alignItemWithTrigger={alignItemWithTrigger}
          className={contentClassName}
        >
          {children}
        </SelectContent>
      </Select>

      {canClear ? (
        <button
          type="button"
          onClick={() => onValueChange(resetValue)}
          aria-label={clearLabel}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  )
}
