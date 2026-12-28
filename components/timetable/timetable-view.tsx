"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { useParams, useRouter } from "next/navigation"
import {
  FileSpreadsheet,
  AlertTriangle,
  DoorOpen,
  UserRound,
} from "lucide-react"

import { UploadAssignmentButton } from "@/components/import/upload-assignment-button"
import { TimetableSkeleton } from "@/components/skeletons"
import { ConflictDrawer } from "@/components/timetable/conflict-drawer"
import { pagePad, sectionGap } from "@/components/timetable/layout"
import { TimetableEmpty } from "@/components/timetable/timetable-empty"
import {
  TimetableGrid,
  type TimetableGridHandle,
  type TimetableScrollState,
} from "@/components/timetable/timetable-grid"
import { TimetableHeader } from "@/components/timetable/timetable-header"
import { TimetableMobile } from "@/components/timetable/timetable-mobile"
import { TimetableToolbar } from "@/components/timetable/timetable-toolbar"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  detailConflictsFor,
  findScheduleConflicts,
  summarizeConflictsFor,
  periodsOverlap,
  parseWeeksToSet,
  setsIntersect,
  type ScheduleConflict,
} from "@/lib/schedule-conflicts"

// Dialog chỉ tải khi người dùng click card đầu tiên — giảm bundle ban đầu
const TimetableDialog = dynamic(
  () =>
    import("@/components/timetable/timetable-dialog").then(
      (m) => m.TimetableDialog
    ),
  { ssr: false }
)
import { Button } from "@/components/ui/button"

import {
  defaultTimetableFilters,
  filterSchedules,
  getUniqueCourses,
  getUniqueLanguages,
  getUniqueLecturers,
  getUniqueRooms,
} from "@/lib/schedule-filters"
import { departmentStore, useDepartments } from "@/lib/department-store"
import { useLecturers } from "@/lib/lecturer-store"
import { CalendarInviteDialog } from "@/components/timetable/calendar-invite-dialog"
import {
  assignedTeacherOf,
  buildDeptSchedules,
  getEffectiveAssignment,
} from "@/lib/schedule-builder"
import { appToast } from "@/lib/app-toast"
import { cn } from "@/lib/utils"
import { slugifyVi } from "@/lib/vi-text"
import type { Schedule, TimetableFilters } from "@/types/timetable"

/** Tham chiếu cố định để không làm useMemo phụ thuộc tính lại mỗi render */
const NO_HIDDEN_COURSES: string[] = []

const hiddenCoursesKey = (deptId: string) =>
  `timetable-hidden-courses:${deptId}`

function readHiddenCourses(deptId: string | null): string[] {
  if (!deptId || typeof window === "undefined") return []
  try {
    const saved = window.localStorage.getItem(hiddenCoursesKey(deptId))
    const parsed: unknown = saved ? JSON.parse(saved) : []
    return Array.isArray(parsed)
      ? parsed.filter((value): value is string => typeof value === "string")
      : []
  } catch {
    return []
  }
}

export function TimetableView() {
  const [filters, setFilters] = React.useState<TimetableFilters>(
    defaultTimetableFilters
  )
  /** Chỉ giữ id — object schedule luôn được suy ra từ dữ liệu mới nhất */
  const [selectedId, setSelectedId] = React.useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [conflictWarning, setConflictWarning] = React.useState<{
    schedule: Schedule
    conflicts: ScheduleConflict[]
  } | null>(null)
  const [scrollState, setScrollState] = React.useState<TimetableScrollState>({
    canScrollLeft: false,
    canScrollRight: false,
  })
  const searchInputRef = React.useRef<HTMLInputElement>(null)
  const gridRef = React.useRef<TimetableGridHandle>(null)

  const handleScrollByViewport = React.useCallback((direction: 1 | -1) => {
    gridRef.current?.scrollByViewport(direction)
  }, [])

  const { departments, hydrated } = useDepartments()
  // Danh sách giảng viên đầy đủ — để điền MSCB khi xuất Excel
  const { lecturers: lecturerRoster } = useLecturers()
  const router = useRouter()
  const params = useParams<{ dept?: string }>()
  const deptParam = params.dept ?? null

  // Khoa đang xem: theo route param, mặc định khoa đầu tiên.
  // Mọi mutate của store đều tạo mảng `departments` mới nên chỉ cần phụ
  // thuộc vào nó — `version` là dependency thừa.
  const dept = React.useMemo(
    () =>
      departments.find(
        (d) =>
          d.id === deptParam ||
          d.routeAliases?.includes(deptParam ?? "") ||
          slugifyVi(d.name, "khoa") === deptParam
      ) ??
      departments[0] ??
      null,
    [departments, deptParam]
  )

  // Môn bị ẩn lưu riêng theo từng khoa. Nạp lại ngay trong lúc render khi
  // đổi khoa (thay vì useEffect) để không có khung hình nào dùng nhầm danh
  // sách môn ẩn của khoa trước.
  const deptId = dept?.id ?? null
  const [hiddenState, setHiddenState] = React.useState<{
    deptId: string | null
    courses: string[]
  }>({ deptId: null, courses: [] })
  if (hiddenState.deptId !== deptId) {
    setHiddenState({ deptId, courses: readHiddenCourses(deptId) })
  }
  const hiddenCourses =
    hiddenState.deptId === deptId ? hiddenState.courses : NO_HIDDEN_COURSES

  const updateHiddenCourses = (next: string[]) => {
    setHiddenState({ deptId, courses: next })
    if (!dept) return
    try {
      window.localStorage.setItem(
        hiddenCoursesKey(dept.id),
        JSON.stringify(next)
      )
    } catch {
      // Giữ trạng thái trong phiên nếu bộ nhớ trình duyệt không khả dụng.
    }
  }

  const toggleCourseVisibility = (course: string) => {
    updateHiddenCourses(
      hiddenCourses.includes(course)
        ? hiddenCourses.filter((item) => item !== course)
        : [...hiddenCourses, course]
    )
  }

  React.useEffect(() => {
    if (!hydrated || !deptParam || !dept) return
    const canonicalRouteId = slugifyVi(dept.name, "khoa")
    if (deptParam !== canonicalRouteId) {
      router.replace(`/timetable/${canonicalRouteId}`)
    }
  }, [dept, deptParam, hydrated, router])

  const baseSchedules = React.useMemo<Schedule[]>(
    () => (dept ? buildDeptSchedules(dept) : []),
    [dept]
  )

  const filtered = React.useMemo(
    () =>
      filterSchedules(baseSchedules, filters).filter(
        (schedule) => !hiddenCourses.includes(schedule.courseName)
      ),
    [baseSchedules, filters, hiddenCourses]
  )

  /** Trùng lịch toàn khoa — recompute mỗi khi baseSchedules đổi */
  const conflictIndex = React.useMemo(
    () => findScheduleConflicts(baseSchedules),
    [baseSchedules]
  )

  const conflictHints = React.useMemo(() => {
    const map = new Map<string, string>()
    for (const id of conflictIndex.conflictIds) {
      map.set(id, summarizeConflictsFor(id, conflictIndex))
    }
    return map
  }, [conflictIndex])

  const scheduleById = React.useMemo(() => {
    const map = new Map<string, Schedule>()
    for (const s of baseSchedules) map.set(s.id, s)
    return map
  }, [baseSchedules])

  /**
   * Card đang mở luôn lấy bản mới nhất từ `baseSchedules` thay vì giữ một
   * snapshot rồi đồng bộ lại bằng effect + setState (gây cascading render).
   */
  const selected = React.useMemo(
    () =>
      selectedId
        ? (baseSchedules.find((s) => s.id === selectedId) ?? null)
        : null,
    [selectedId, baseSchedules]
  )

  const selectedConflictMessages = React.useMemo(() => {
    if (!selected) return undefined
    const details = detailConflictsFor(selected.id, conflictIndex)
    return details.length > 0 ? details : undefined
  }, [selected, conflictIndex])

  /** GV đang dạy cùng khung giờ với selected — vô hiệu hóa trong picker */
  const conflictingLecturers = React.useMemo(() => {
    if (!selected) return undefined
    const set = new Set<string>()
    const selectedWeeks = parseWeeksToSet(selected.weeks)
    for (const s of baseSchedules) {
      if (s.id === selected.id) continue
      if (!periodsOverlap(selected, s)) continue
      if (!setsIntersect(selectedWeeks, parseWeeksToSet(s.weeks))) continue
      const name = assignedTeacherOf(s)
      if (name) set.add(name)
    }
    return set.size > 0 ? set : undefined
  }, [selected, baseSchedules])

  const lecturers = React.useMemo(
    () => getUniqueLecturers(baseSchedules),
    [baseSchedules]
  )
  const courses = React.useMemo(
    () => getUniqueCourses(baseSchedules),
    [baseSchedules]
  )
  const rooms = React.useMemo(
    () => getUniqueRooms(baseSchedules),
    [baseSchedules]
  )
  const languages = React.useMemo(
    () => getUniqueLanguages(baseSchedules),
    [baseSchedules]
  )

  const handleSelect = (schedule: Schedule) => {
    const conflicts = conflictIndex.byScheduleId.get(schedule.id)
    // Trùng giảng viên cần cảnh báo trước để người dùng biết vì sao lựa chọn
    // đó bị khóa. Trùng phòng không ngăn mở nhóm: người dùng vẫn cần vào tab
    // Phân công để gán giảng viên, còn lịch/phòng sẽ được sửa khi nhập file.
    if (conflicts?.some((conflict) => conflict.kind === "lecturer")) {
      setConflictWarning({ schedule, conflicts })
      return
    }
    setSelectedId(schedule.id)
    setDialogOpen(true)
  }

  const clearFilters = () => setFilters(defaultTimetableFilters())

  const currentAssignment = React.useMemo(() => {
    if (!dept || !selected) return undefined
    const section = dept.sections.find(
      (s) => `${s.code}-${s.group}` === selected.sectionKey
    )
    if (!section) return undefined
    return getEffectiveAssignment(dept, section)
  }, [dept, selected])

  const handleExport = () => {
    const rows = [
      [
        "courseCode",
        "courseName",
        "lecturer",
        "room",
        "day",
        "startPeriod",
        "endPeriod",
        "className",
        "capacity",
        "weeks",
      ],
      ...filtered.map((s) => [
        s.courseCode,
        s.courseName,
        s.lecturer,
        s.room,
        String(s.day),
        String(s.startPeriod),
        String(s.endPeriod),
        s.className,
        String(s.capacity),
        s.weeks,
      ]),
    ]

    const quote = (cell: string) => `"${cell.replaceAll('"', '""')}"`
    const csv = rows
      .map((row) => row.map((cell) => quote(String(cell))).join(","))
      .join("\r\n")

    // UTF-8 BOM so Excel renders Vietnamese correctly
    const blob = new Blob(["﻿" + csv], {
      type: "text/csv;charset=utf-8;",
    })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `timetable-${dept?.id ?? "export"}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const [exporting, setExporting] = React.useState(false)
  const [calendarOpen, setCalendarOpen] = React.useState(false)

  /** Xuất file phân công theo mẫu của Khoa — mọi khoa / tổ đang có */
  const runExcelExport = async () => {
    if (exporting || departments.length === 0) return
    setExporting(true)
    try {
      // Import lười — thư viện xlsx chỉ tải khi bấm xuất
      const mod = await import("@/lib/export-assignment-xlsx")
      const stamp = new Date().toISOString().slice(0, 10).replaceAll("-", "")
      const fileName = `PhancongGD_ToCM_${stamp}.xlsx`
      mod.downloadAssignmentWorkbook(departments, lecturerRoster, fileName)
      const { rows, assigned } = mod.summarizeExport(departments)
      appToast.success(
        "Đã tải file Excel phân công",
        `${fileName} · ${departments.length} sheet · ${assigned}/${rows} dòng đã phân công`
      )
    } catch (e) {
      console.error("[export-assignment-xlsx]", e)
      appToast.error("Xuất file Excel thất bại", "Thử lại sau giây lát.")
    } finally {
      setExporting(false)
    }
  }

  const runVisualExport = async (kind: "image" | "pdf") => {
    const node = gridRef.current?.getExportNode()
    if (!node || exporting) return
    setExporting(true)
    try {
      // Import lười — html-to-image/jspdf chỉ tải khi bấm export
      const mod = await import("@/lib/export-timetable")
      const fileName = `timetable-${dept?.id ?? "export"}`
      if (kind === "image") {
        await mod.exportTimetableAsImage(node, fileName)
      } else {
        await mod.exportTimetableAsPdf(node, fileName, dept?.name)
      }
      appToast.success(
        kind === "image" ? "Đã tải ảnh PNG" : "Đã tải file PDF",
        `${fileName}.${kind === "image" ? "png" : "pdf"}`
      )
    } catch (e) {
      console.error("[export-timetable]", e)
      appToast.error(
        "Xuất file thất bại",
        "Thử lại hoặc thu nhỏ bộ lọc để giảm kích thước grid."
      )
    } finally {
      setExporting(false)
    }
  }

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener("keydown", onKeyDown)
    return () => window.removeEventListener("keydown", onKeyDown)
  }, [])

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col", sectionGap)}>
        <TimetableHeader
          onExport={handleExport}
          onExportImage={() => void runVisualExport("image")}
          onExportPdf={() => void runVisualExport("pdf")}
          onExportExcel={() => void runExcelExport()}
          onSendCalendar={dept ? () => setCalendarOpen(true) : undefined}
          exporting={exporting}
          departmentName={dept?.name}
          departments={departments}
          currentDeptId={dept?.id}
          conflictSlot={<ConflictDrawer index={conflictIndex} />}
        />
        <CalendarInviteDialog
          open={calendarOpen}
          onOpenChange={setCalendarOpen}
          dept={dept}
          roster={lecturerRoster}
        />

        <TimetableToolbar
          filters={filters}
          lecturers={lecturers}
          courses={courses}
          rooms={rooms}
          languages={languages}
          searchInputRef={searchInputRef}
          onFiltersChange={setFilters}
          hiddenCourses={hiddenCourses}
          onToggleCourseVisibility={toggleCourseVisibility}
          onShowAllCourses={() => updateHiddenCourses([])}
          scrollState={scrollState}
          onScrollByViewport={handleScrollByViewport}
        />

        <main className="min-h-0 flex-1 overflow-hidden">
          {!hydrated ? (
            // Skeleton đúng hình lưới thay vì một dòng chữ — không nhảy layout
            // khi dữ liệu về, và đồng bộ với các trang còn lại
            <TimetableSkeleton />
          ) : !dept ? (
            // Chưa có khoa nào — hướng dẫn upload
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center gap-4 px-6 text-center">
              <div className="flex size-11 items-center justify-center rounded-2xl border border-border/70 bg-muted/40">
                <FileSpreadsheet className="size-4 text-muted-foreground" />
              </div>
              <div className="flex max-w-sm flex-col gap-1.5">
                <p className="text-base font-semibold tracking-tight text-foreground">
                  Chưa có dữ liệu thời khóa biểu
                </p>
                <p className="text-sm text-muted-foreground">
                  Upload file Excel phân công giảng dạy (.xlsx) và chọn khoa /
                  tổ để hiển thị lịch học.
                </p>
              </div>
              <div data-tour="upload">
                <UploadAssignmentButton className="rounded-xl border border-border/80" />
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <TimetableEmpty onClear={clearFilters} />
          ) : (
            <>
              <div data-tour="grid" className="hidden h-full md:block">
                <TimetableGrid
                  ref={gridRef}
                  schedules={filtered}
                  selectedId={selected?.id}
                  onSelect={handleSelect}
                  onScrollStateChange={setScrollState}
                  conflictIds={conflictIndex.conflictIds}
                  conflictHints={conflictHints}
                />
              </div>
              <div className="scrollbar-minimal h-full overflow-y-auto md:hidden">
                <TimetableMobile
                  schedules={filtered}
                  onSelect={handleSelect}
                  conflictIds={conflictIndex.conflictIds}
                  conflictHints={conflictHints}
                />
              </div>
            </>
          )}
        </main>
      </div>

      <Dialog
        open={!!conflictWarning}
        onOpenChange={(open) => {
          if (!open) setConflictWarning(null)
        }}
      >
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-[520px]">
          {conflictWarning ? (
            <div className="flex max-h-[85dvh] flex-col gap-4 overflow-y-auto p-6">
              <DialogHeader className="gap-2">
                <DialogTitle className="flex items-center gap-2 text-destructive">
                  <AlertTriangle className="size-5 shrink-0" />
                  Cảnh báo trùng lịch
                </DialogTitle>
                <DialogDescription>
                  Nhóm{" "}
                  <span className="font-mono font-medium text-foreground">
                    {conflictWarning.schedule.className}
                  </span>{" "}
                  ({conflictWarning.schedule.courseCode} ·{" "}
                  {conflictWarning.schedule.courseName}) bị trùng lịch.
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-2.5">
                {conflictWarning.conflicts.map((c, i) => {
                  const otherId =
                    c.aId === conflictWarning.schedule.id ? c.bId : c.aId
                  const other = scheduleById.get(otherId)
                  const Icon = c.kind === "lecturer" ? UserRound : DoorOpen
                  const kindLabel =
                    c.kind === "lecturer"
                      ? "Trùng giảng viên"
                      : "Trùng phòng học"

                  return (
                    <div
                      key={`${c.kind}-${c.resource}-${otherId}-${i}`}
                      className="rounded-xl border border-destructive/20 bg-destructive/5 px-3.5 py-3"
                    >
                      <div className="mb-2 flex items-center gap-2">
                        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-destructive/20 bg-background text-destructive">
                          <Icon className="size-3.5" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-medium text-destructive">
                            {kindLabel}: {c.resource}
                          </p>
                        </div>
                      </div>
                      {other ? (
                        <div className="flex flex-col gap-1 text-xs leading-relaxed text-muted-foreground">
                          <p>
                            <span className="font-medium text-foreground">
                              {conflictWarning.schedule.courseCode} · nhóm{" "}
                              {conflictWarning.schedule.className}
                            </span>{" "}
                            trùng với{" "}
                            <span className="font-medium text-foreground">
                              {other.courseCode} · nhóm {other.className}
                            </span>
                          </p>
                          <p>{other.courseName}</p>
                          <p className="text-muted-foreground/70">{c.title}</p>
                        </div>
                      ) : (
                        <p className="text-xs text-muted-foreground">
                          {c.title}
                        </p>
                      )}
                    </div>
                  )
                })}
              </div>

              <div className="flex justify-end">
                <Button
                  variant="outline"
                  className="rounded-xl"
                  onClick={() => setConflictWarning(null)}
                >
                  Đóng
                </Button>
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <TimetableDialog
        schedule={selected}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        assignment={currentAssignment}
        conflictMessages={selectedConflictMessages}
        conflictingLecturers={conflictingLecturers}
        filterDepartmentId={dept?.id}
        onAssignmentChange={
          dept && selected
            ? (patch) => {
                // Ghi store → departments đổi ref → baseSchedules và
                // conflictIndex tự recompute, `selected` bám theo id
                departmentStore.assign(dept.id, selected.sectionKey, patch)
              }
            : undefined
        }
      />
    </div>
  )
}
