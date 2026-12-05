"use client"

import * as React from "react"
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ChevronsUpDown,
  Clock,
  Eye,
  EyeOff,
  MapPin,
} from "lucide-react"

import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  getPeriodRangeLabel,
  getSectionDayLabel,
} from "@/data/timetable-constants"
import { LecturerPicker } from "@/components/import/lecturer-picker"
import { cn } from "@/lib/utils"
import type { Course } from "@/types/course"
import type { Assignment } from "@/types/import"
import { SECTION_LANGUAGE_LABEL, type CourseSection } from "@/types/section"
import {
  calculateGroupWorkload,
  suggestComponentType,
  suggestProgramType,
  type TeachingComponentType,
} from "@/lib/teaching-workload"

/** Nhớ lựa chọn ẩn/hiện cột Loại GD + CTĐT theo từng máy */
const KPI_INPUTS_STORAGE_KEY = "course-sections-show-kpi-inputs"

function readShowKpiInputs(): boolean {
  if (typeof window === "undefined") return true
  try {
    return window.localStorage.getItem(KPI_INPUTS_STORAGE_KEY) !== "0"
  } catch {
    return true
  }
}

/** Giá trị "chưa chọn" của Select — Base UI cần một value khác rỗng */
const UNSET = "__unset__"

/**
 * Nhãn hiển thị trên nút Select. Thiếu `items` thì Base UI in ra value thô
 * (vd. "__unset__") thay vì nhãn của mục đang chọn.
 */
const COMPONENT_TYPE_ITEMS: Record<string, string> = {
  LT: "LT",
  BT: "BT",
  TN: "TN",
  BTL: "BTL",
  DA: "ĐA",
}

const PROGRAM_TYPE_ITEMS: Record<string, string> = {
  [UNSET]: "Chọn",
  undergraduate: "ĐH",
  graduate: "SĐH",
}

type CourseSectionsDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  course: Course | null
  sections: CourseSection[]
  getAssignment?: (section: CourseSection) => Assignment
  onAssign?: (key: string, patch: Assignment) => void
  /** Mô tả trùng lịch của một nhóm (nếu có) — hiện cảnh báo trên hàng */
  getConflict?: (section: CourseSection) => string | undefined
  /** Tên GV trùng lịch với nhóm này — vô hiệu hóa trong picker */
  getConflictingLecturers?: (section: CourseSection) => Set<string> | undefined
  /** ID khoa hiện tại — để filter picker theo khoa chính + thỉnh giảng */
  filterDepartmentId?: string
}

type SortKey =
  | "group"
  | "day"
  | "period"
  | "room"
  | "capacity"
  | "weeks"
  | "language"
  | "teacher"

type SortState = { key: SortKey; dir: 1 | -1 }

/**
 * Header cột sort được — hỗ trợ multi-sort:
 * - Click: sort theo cột này (bỏ các cột khác); click tiếp đảo chiều / bỏ
 * - Shift+Click: THÊM cột vào chuỗi sort (ưu tiên theo thứ tự thêm),
 *   hiện số thứ tự ①②③ cạnh mũi tên
 */
function SortableHead({
  label,
  sortKey,
  sorts,
  onSort,
  className,
}: {
  label: string
  sortKey: SortKey
  sorts: SortState[]
  onSort: (key: SortKey, additive: boolean) => void
  className?: string
}) {
  const index = sorts.findIndex((s) => s.key === sortKey)
  const active = index >= 0
  const dir = active ? sorts[index].dir : null
  return (
    <TableHead
      className={cn("sticky top-0 z-20 border-b bg-background p-0", className)}
    >
      <button
        type="button"
        onClick={(e) => onSort(sortKey, e.shiftKey)}
        title={`${label} — click để sort, Shift+click để sort thêm cột`}
        className={cn(
          "flex h-10 w-full items-center gap-1 px-2 text-left font-medium",
          "transition-colors hover:text-foreground",
          active ? "text-foreground" : "text-muted-foreground"
        )}
      >
        {label}
        {active ? (
          <span className="flex shrink-0 items-center gap-0.5">
            {dir === 1 ? (
              <ArrowUp className="size-3" />
            ) : (
              <ArrowDown className="size-3" />
            )}
            {sorts.length > 1 ? (
              <span className="font-mono text-[10px] text-muted-foreground tabular-nums">
                {index + 1}
              </span>
            ) : null}
          </span>
        ) : (
          <ChevronsUpDown className="size-3 shrink-0 opacity-40" />
        )}
      </button>
    </TableHead>
  )
}

export function CourseSectionsDialog({
  open,
  onOpenChange,
  course,
  sections,
  getAssignment,
  onAssign,
  getConflict,
  getConflictingLecturers,
  filterDepartmentId,
}: CourseSectionsDialogProps) {
  const [sorts, setSorts] = React.useState<SortState[]>([])
  const [showKpiInputs, setShowKpiInputs] = React.useState(readShowKpiInputs)

  const toggleKpiInputs = () => {
    const next = !showKpiInputs
    setShowKpiInputs(next)
    try {
      window.localStorage.setItem(KPI_INPUTS_STORAGE_KEY, next ? "1" : "0")
    } catch {
      // Bộ nhớ trình duyệt bị chặn — chỉ giữ trong phiên
    }
  }

  /**
   * Reset sắp xếp khi chuyển sang môn khác — điều chỉnh state ngay trong
   * render thay vì dùng effect, tránh một lượt render thừa với sort cũ.
   */
  const sortKey = open ? (course?.code ?? "") : ""
  const [prevSortKey, setPrevSortKey] = React.useState(sortKey)
  if (prevSortKey !== sortKey) {
    setPrevSortKey(sortKey)
    setSorts([])
  }

  if (!course) return null

  const assignable = Boolean(getAssignment && onAssign)
  const conflictCount = getConflict
    ? sections.filter((s) => getConflict(s)).length
    : 0
  const sectionsByGroup = new Map<string, CourseSection[]>()
  for (const section of sections) {
    const key = `${section.code}-${section.group}`
    const rows = sectionsByGroup.get(key) ?? []
    rows.push(section)
    sectionsByGroup.set(key, rows)
  }

  const toggleSort = (key: SortKey, additive: boolean) => {
    setSorts((prev) => {
      const idx = prev.findIndex((s) => s.key === key)

      if (additive) {
        // Shift+click: thêm/sửa cột trong chuỗi, giữ các cột khác
        if (idx === -1) return [...prev, { key, dir: 1 }]
        if (prev[idx].dir === 1)
          return prev.map((s, i) => (i === idx ? { key, dir: -1 } : s))
        return prev.filter((_, i) => i !== idx) // bỏ cột khỏi chuỗi
      }

      // Click thường: chỉ sort cột này
      if (idx === -1 || prev.length > 1) return [{ key, dir: 1 }]
      if (prev[idx].dir === 1) return [{ key, dir: -1 }]
      return []
    })
  }

  const sortValue = (s: CourseSection, key: SortKey): string | number => {
    switch (key) {
      case "group":
        return s.group
      case "day":
        return s.day
      case "period":
        return s.startPeriod * 100 + s.endPeriod
      case "room":
        return s.room
      case "capacity":
        return s.capacity
      case "weeks":
        return s.weeksLabel
      case "language":
        return s.language
      case "teacher":
        return getAssignment?.(s).teacher ?? "￿" // chưa phân công xuống cuối
    }
  }

  // Multi-sort theo thứ tự chuỗi; mặc định: mã + nhóm (A01 → CC → L → TN)
  const sorted = [...sections].sort((a, b) => {
    for (const { key, dir } of sorts) {
      const va = sortValue(a, key)
      const vb = sortValue(b, key)
      const cmp =
        typeof va === "number" && typeof vb === "number"
          ? va - vb
          : String(va).localeCompare(String(vb), "vi")
      if (cmp !== 0) return cmp * dir
    }
    return a.code.localeCompare(b.code) || a.group.localeCompare(b.group)
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "gap-0 overflow-hidden p-0",
          assignable ? "sm:max-w-5xl" : "sm:max-w-3xl"
        )}
      >
        <div className="flex max-h-[80dvh] min-w-0 flex-col gap-4 p-4 sm:p-6">
          <DialogHeader className="shrink-0 gap-1.5">
            <DialogTitle className="text-lg font-semibold tracking-tight">
              {course.name}
            </DialogTitle>
            <DialogDescription className="flex flex-wrap items-center gap-2">
              <Badge
                variant="outline"
                className="font-mono text-xs tabular-nums"
              >
                {course.code}
              </Badge>
              <span>
                {sections.length > 0
                  ? `${sections.length} nhóm lớp`
                  : "Chưa có nhóm lớp"}
              </span>
              {conflictCount > 0 ? (
                <Badge variant="destructive" className="gap-1 text-[10px]">
                  <AlertTriangle className="size-3" />
                  {conflictCount} nhóm trùng lịch
                </Badge>
              ) : null}
              {assignable && sections.length > 0 ? (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="ml-auto h-7 gap-1.5 text-xs"
                  onClick={toggleKpiInputs}
                  title="Loại GD và CTĐT chỉ dùng để tính KPI dự kiến"
                >
                  {showKpiInputs ? (
                    <EyeOff className="size-3.5" />
                  ) : (
                    <Eye className="size-3.5" />
                  )}
                  {showKpiInputs ? "Ẩn Loại GD, CTĐT" : "Hiện Loại GD, CTĐT"}
                </Button>
              ) : null}
            </DialogDescription>
          </DialogHeader>

          {sections.length === 0 ? (
            <div className="flex min-h-32 flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/70 text-sm text-muted-foreground">
              <Clock className="size-4 opacity-50" />
              Chưa có dữ liệu tiết / lịch tuần cho môn này.
            </div>
          ) : (
            /*
             * Một scrollport duy nhất (x + y).
             * Bỏ overflow-x-auto lồng nhau của Table — sticky header mới bám được.
             */
            <div className="scrollbar-minimal min-h-0 min-w-0 flex-1 overflow-auto rounded-xl border border-border/70">
              <Table
                containerClassName="overflow-visible"
                className={cn(
                  !assignable
                    ? "min-w-[640px]"
                    : showKpiInputs
                      ? "min-w-[1240px]"
                      : "min-w-[1020px]",
                  "border-separate border-spacing-0",
                  "[&_td]:py-2 [&_td:first-child]:pl-3 [&_th:first-child]:pl-3",
                  "[&_td:last-child]:pr-3 [&_th:last-child]:pr-3"
                )}
              >
                <TableHeader className="sticky top-0 z-20 [&_tr]:border-b-0">
                  <TableRow className="hover:bg-transparent">
                    <TableHead className="sticky top-0 z-20 w-[70px] border-b bg-background">
                      MSMH
                    </TableHead>
                    <SortableHead
                      label="Nhóm"
                      sortKey="group"
                      sorts={sorts}
                      onSort={toggleSort}
                      className="w-[80px]"
                    />
                    <SortableHead
                      label="Thứ"
                      sortKey="day"
                      sorts={sorts}
                      onSort={toggleSort}
                      className="w-[80px]"
                    />
                    <SortableHead
                      label="Tiết"
                      sortKey="period"
                      sorts={sorts}
                      onSort={toggleSort}
                    />
                    <SortableHead
                      label="Phòng"
                      sortKey="room"
                      sorts={sorts}
                      onSort={toggleSort}
                      className="w-[110px]"
                    />
                    <SortableHead
                      label="Sĩ số"
                      sortKey="capacity"
                      sorts={sorts}
                      onSort={toggleSort}
                      className="hidden w-[80px] sm:table-cell"
                    />
                    <SortableHead
                      label="Tuần học"
                      sortKey="weeks"
                      sorts={sorts}
                      onSort={toggleSort}
                      className="hidden md:table-cell"
                    />
                    <SortableHead
                      label="NN"
                      sortKey="language"
                      sorts={sorts}
                      onSort={toggleSort}
                      className="w-[60px]"
                    />
                    {/*
                      Cột quan trọng (CB giảng dạy, KPI) đứng ngay sau NN để
                      không bị đẩy ra khỏi khung nhìn; hai cột nhập liệu cho
                      KPI (Loại GD, CTĐT) dồn về cuối bảng.
                    */}
                    {assignable ? (
                      <>
                        <SortableHead
                          label="CB giảng dạy"
                          sortKey="teacher"
                          sorts={sorts}
                          onSort={toggleSort}
                          className="w-[200px]"
                        />
                        <TableHead className="sticky top-0 z-20 w-[110px] border-b bg-background text-right">
                          KPI dự kiến
                        </TableHead>
                        {showKpiInputs ? (
                          <>
                            <TableHead className="sticky top-0 z-20 w-[110px] border-b bg-background">
                              Loại GD
                            </TableHead>
                            <TableHead className="sticky top-0 z-20 w-[110px] border-b bg-background">
                              CTĐT
                            </TableHead>
                          </>
                        ) : null}
                      </>
                    ) : null}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted.map((s) => {
                    const conflict = getConflict?.(s)
                    const assignment = getAssignment?.(s) ?? {}
                    const teacher = assignment.teacher
                    const unassigned = assignable && !teacher
                    const key = `${s.code}-${s.group}`
                    const groupSections = sectionsByGroup.get(key) ?? [s]
                    const groupWorkload = calculateGroupWorkload(
                      groupSections.map((section) => ({
                        ...section,
                        lead: undefined,
                        teacher: undefined,
                        department: "",
                        sheet: "",
                      })),
                      assignment
                    )
                    const suggestedType = suggestComponentType(s.courseName)
                    const suggestedProgram = suggestProgramType(s.code)
                    return (
                      <TableRow
                        key={`${s.code}-${s.group}`}
                        className={cn(
                          (conflict || unassigned) && "bg-destructive/5"
                        )}
                      >
                        <TableCell className="font-mono text-xs text-muted-foreground tabular-nums">
                          {s.code}
                        </TableCell>
                        <TableCell>
                          <span className="flex items-center gap-1">
                            <Badge
                              variant="secondary"
                              className="font-mono text-[11px]"
                            >
                              {s.group}
                            </Badge>
                            {conflict ? (
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <span className="inline-flex text-destructive" />
                                  }
                                >
                                  <AlertTriangle className="size-3.5" />
                                </TooltipTrigger>
                                <TooltipContent className="max-w-xs whitespace-pre-line">
                                  {conflict}
                                </TooltipContent>
                              </Tooltip>
                            ) : null}
                          </span>
                        </TableCell>
                        <TableCell className="text-[13px]">
                          {getSectionDayLabel(s.day)}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-col gap-0.5">
                            <span className="text-[13px]">
                              Tiết {s.startPeriod}–{s.endPeriod}
                            </span>
                            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                              {getPeriodRangeLabel(s.startPeriod, s.endPeriod)}
                            </span>
                          </div>
                        </TableCell>
                        <TableCell>
                          <span className="flex items-center gap-1 text-[13px] text-muted-foreground">
                            <MapPin className="size-3 shrink-0 opacity-60" />
                            {s.room}
                          </span>
                        </TableCell>
                        <TableCell className="hidden text-center font-mono text-xs text-muted-foreground tabular-nums sm:table-cell">
                          {s.capacity}
                        </TableCell>
                        <TableCell className="hidden font-mono text-xs text-muted-foreground tabular-nums md:table-cell">
                          {s.weeksLabel}
                        </TableCell>
                        <TableCell className="text-center">
                          {/*
                            Bảng giữ mã ngắn "V" / "TA" cho gọn, tooltip nói
                            rõ nghĩa — mã trần không có ngữ cảnh gì.
                          */}
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <Badge
                                  variant={
                                    s.language === "V" ? "outline" : "default"
                                  }
                                  className="cursor-default text-[10px]"
                                />
                              }
                            >
                              {s.language}
                            </TooltipTrigger>
                            <TooltipContent>
                              {SECTION_LANGUAGE_LABEL[s.language]}
                            </TooltipContent>
                          </Tooltip>
                        </TableCell>
                        {assignable ? (
                          <>
                            <TableCell>
                              <LecturerPicker
                                value={getAssignment!(s).teacher ?? null}
                                onValueChange={(value) =>
                                  onAssign!(key, {
                                    teacher: value ?? undefined,
                                  })
                                }
                                placeholder="Chọn CB giảng dạy…"
                                disabledValues={getConflictingLecturers?.(s)}
                                filterDepartmentId={filterDepartmentId}
                              />
                            </TableCell>
                            <TableCell className="text-right">
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <span className="font-mono text-xs text-muted-foreground tabular-nums" />
                                  }
                                >
                                  {groupWorkload.hours === null
                                    ? "Thiếu dữ liệu"
                                    : `${groupWorkload.hours.toFixed(2)} giờ${groupWorkload.inferredType || groupWorkload.inferredProgram ? "*" : ""}`}
                                </TooltipTrigger>
                                <TooltipContent className="max-w-sm whitespace-pre-line">
                                  {groupWorkload.explanation}
                                  {groupWorkload.inferredType
                                    ? "\nLoại GD đang là gợi ý theo tên môn; hãy xác nhận ở cột Loại GD."
                                    : ""}
                                  {groupWorkload.inferredProgram
                                    ? `\nCTĐT đang là gợi ý (${groupWorkload.programType === "graduate" ? "SĐH" : "ĐH"}) theo mã môn; hãy xác nhận ở cột CTĐT.`
                                    : ""}
                                  {groupWorkload.ruleVersion ===
                                  "262-estimated-from-261"
                                    ? "\nRule 262 ước tính theo dữ liệu kỳ 261."
                                    : ""}
                                </TooltipContent>
                              </Tooltip>
                            </TableCell>
                            {showKpiInputs ? (
                              <>
                                <TableCell>
                                  <Select
                                    items={{
                                      ...COMPONENT_TYPE_ITEMS,
                                      [UNSET]: suggestedType
                                        ? `Gợi ý ${suggestedType}`
                                        : "Chưa chọn",
                                    }}
                                    value={assignment.componentType || UNSET}
                                    onValueChange={(value) =>
                                      onAssign!(key, {
                                        componentType:
                                          !value || value === UNSET
                                            ? ""
                                            : (value as TeachingComponentType),
                                      })
                                    }
                                  >
                                    <SelectTrigger
                                      size="sm"
                                      className="w-[100px] text-xs"
                                    >
                                      <SelectValue placeholder="Loại GD" />
                                    </SelectTrigger>
                                    <SelectContent>
                                      <SelectItem value={UNSET}>
                                        {suggestedType
                                          ? `Gợi ý ${suggestedType}`
                                          : "Chưa chọn"}
                                      </SelectItem>
                                      {(
                                        [
                                          ["LT", "Lý thuyết"],
                                          ["BT", "Bài tập"],
                                          ["TN", "Thí nghiệm"],
                                          ["BTL", "Bài tập lớn"],
                                          ["DA", "Đồ án"],
                                        ] as const
                                      ).map(([value, label]) => (
                                        <SelectItem key={value} value={value}>
                                          {value} · {label}
                                        </SelectItem>
                                      ))}
                                    </SelectContent>
                                  </Select>
                                </TableCell>
                                <TableCell>
                                  {groupWorkload.componentType === "LT" &&
                                  s.language === "V" ? (
                                    <Select
                                      items={{
                                        ...PROGRAM_TYPE_ITEMS,
                                        [UNSET]: `Gợi ý ${suggestedProgram === "graduate" ? "SĐH" : "ĐH"}`,
                                      }}
                                      value={assignment.programType || UNSET}
                                      onValueChange={(value) =>
                                        onAssign!(key, {
                                          programType:
                                            !value || value === UNSET
                                              ? ""
                                              : (value as
                                                  "undergraduate" | "graduate"),
                                        })
                                      }
                                    >
                                      <SelectTrigger
                                        size="sm"
                                        className="w-[100px] text-xs"
                                      >
                                        <SelectValue placeholder="ĐH / SĐH" />
                                      </SelectTrigger>
                                      <SelectContent>
                                        <SelectItem value={UNSET}>
                                          Gợi ý{" "}
                                          {suggestedProgram === "graduate"
                                            ? "Sau đại học"
                                            : "Đại học"}
                                        </SelectItem>
                                        <SelectItem value="undergraduate">
                                          Đại học
                                        </SelectItem>
                                        <SelectItem value="graduate">
                                          Sau đại học
                                        </SelectItem>
                                      </SelectContent>
                                    </Select>
                                  ) : (
                                    <span className="text-xs text-muted-foreground">
                                      —
                                    </span>
                                  )}
                                </TableCell>
                              </>
                            ) : null}
                          </>
                        ) : null}
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
