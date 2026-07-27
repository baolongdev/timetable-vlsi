"use client"

import * as React from "react"
import { Search, X } from "lucide-react"

import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"

/**
 * Ô tìm kiếm có nút xoá.
 *
 * Gom lại vì trước đây mỗi trang tự dựng một kiểu: toolbar thời khóa biểu có
 * nút xoá, còn trang Môn học / Giảng viên / Lịch hội đồng thì không — cùng
 * một thao tác mà chỗ có chỗ không. Nhãn trợ năng cũng từng viết tiếng Anh
 * ("Clear search") giữa một giao diện tiếng Việt.
 */
export type SearchFieldProps = {
  value: string
  onValueChange: (value: string) => void
  placeholder?: string
  /** Nhãn cho trình đọc màn hình; mặc định lấy theo placeholder */
  label?: string
  inputRef?: React.Ref<HTMLInputElement>
  className?: string
  inputClassName?: string
}

export function SearchField({
  value,
  onValueChange,
  placeholder = "Tìm kiếm…",
  label,
  inputRef,
  className,
  inputClassName,
}: SearchFieldProps) {
  return (
    <div className={cn("relative w-full min-w-0", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input
        ref={inputRef}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label ?? placeholder}
        className={cn(
          "h-10 w-full rounded-xl pr-9 pl-9 shadow-none",
          inputClassName
        )}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onValueChange("")}
          aria-label="Xoá từ khoá tìm kiếm"
          className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-md p-0.5 text-muted-foreground transition-colors hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
        >
          <X className="size-3.5" />
        </button>
      ) : null}
    </div>
  )
}
