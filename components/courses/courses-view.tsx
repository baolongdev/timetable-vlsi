"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { useParams } from "next/navigation"
import {
  AlertTriangle,
  BookOpen,
  FilterX,
  CalendarDays,
  Pencil,
} from "lucide-react"

import { CourseRenameDialog } from "@/components/courses/course-rename-dialog"
import { FilterSelect } from "@/components/filters/filter-select"
import { SearchField } from "@/components/filters/search-field"
import { PageBreadcrumb } from "@/components/layout/page-breadcrumb"
import { PageMenubar } from "@/components/layout/page-menubar"
import { LecturerChip } from "@/components/lecturer-chip"

// Dialog nặng (bảng nhóm lớp + combobox phân công) — tải khi mở lần đầu
const CourseSectionsDialog = dynamic(
  () =>
    import("@/components/courses/course-sections-dialog").then(
      (m) => m.CourseSectionsDialog
    ),
  { ssr: false }
)
import { pagePad } from "@/components/timetable/layout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"

import {
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
} from "@/components/ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Skeleton } from "@/components/ui/skeleton"
import {
  formatLecturerWithStaffId,
  groupLecturersByRole,
} from "@/lib/lecturer-staff"
import { departmentStore, useDepartments } from "@/lib/department-store"
import {
  assignedTeacherOf,
  buildDeptSchedules,
  getEffectiveAssignment,
} from "@/lib/schedule-builder"
import {
  findScheduleConflicts,
  summarizeConflictsFor,
  periodsOverlap,
  parseWeeksToSet,
  setsIntersect,
} from "@/lib/schedule-conflicts"
import { useLecturers } from "@/lib/lecturer-store"
import { calculateCourseWorkload } from "@/lib/teaching-workload"
import { cn } from "@/lib/utils"
import { slugifyVi } from "@/lib/vi-text"
import type { Course } from "@/types/course"
import type { CourseSection } from "@/types/section"

/** Số dòng nạp thêm mỗi lần cuộn tới cuối bảng */
const PAGE_SIZE = 20

export function CoursesView() {
  const [search, setSearch] = React.useState("")
  const [lecturerFilter, setLecturerFilter] = React.useState<string>("all")

  const { departments, hydrated } = useDepartments()
  const { lecturers: roster } = useLecturers()
  const params = useParams<{ dept?: string }>()
  const deptParam = params.dept ?? null

  // Khoa đang xem: theo ?dept=, mặc định khoa đầu tiên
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

  // Dữ liệu từ khoa đang chọn
  const effectiveSections = React.useMemo<CourseSection[]>(() => {
    if (!dept) return []
    return dept.sections.map((s) => ({
      code: s.code,
      courseName: s.courseName,
      group: s.group,
      day: s.day,
      startPeriod: s.startPeriod,
      endPeriod: s.endPeriod,
      capacity: s.capacity,
      room: s.room,
      weeksLabel: s.weeksLabel,
      language: s.language,
    }))
  }, [dept])

  /** Cùng một danh sách Schedule dùng cho mọi tính toán bên dưới */
  const schedules = React.useMemo(
    () => (dept ? buildDeptSchedules(dept) : []),
    [dept]
  )

  // Trùng lịch toàn khoa (CB giảng dạy + phòng) — theo section
  const { conflictByCode, conflictByKey } = React.useMemo(() => {
    const byCode = new Map<string, { count: number; hint: string }>()
    // key = `${code}-${group}` → mô tả trùng (cho dialog nhóm lớp)
    const byKey = new Map<string, string>()
    if (schedules.length === 0) {
      return { conflictByCode: byCode, conflictByKey: byKey }
    }

    const index = findScheduleConflicts(schedules)
    for (const sch of schedules) {
      if (!index.conflictIds.has(sch.id)) continue
      const hint = summarizeConflictsFor(sch.id, index)
      byKey.set(sch.sectionKey, hint)
      const entry = byCode.get(sch.courseCode) ?? { count: 0, hint: "" }
      entry.count += 1
      if (!entry.hint) entry.hint = hint
      byCode.set(sch.courseCode, entry)
    }
    return { conflictByCode: byCode, conflictByKey: byKey }
  }, [schedules])

  /**
   * Tên GV trùng lịch theo từng nhóm — dùng vô hiệu hóa trong picker.
   *
   * Tuần học được parse MỘT lần cho mỗi nhóm trước khi vào vòng lặp đôi.
   * Bản trước gọi `parseWeeksToSet` ngay trong vòng trong, tức n² lần parse
   * chuỗi + dựng Set cho mỗi lần render.
   */
  const conflictingLecturersByKey = React.useMemo(() => {
    const map = new Map<string, Set<string>>()
    const n = schedules.length
    if (n === 0) return map

    const weeks = schedules.map((s) => parseWeeksToSet(s.weeks))
    const teachers = schedules.map(assignedTeacherOf)

    // Chỉ duyệt nửa trên rồi ghi cho cả hai chiều — bỏ được một nửa số cặp
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        if (!periodsOverlap(schedules[i], schedules[j])) continue
        if (!setsIntersect(weeks[i], weeks[j])) continue

        const ti = teachers[i]
        const tj = teachers[j]
        if (tj) {
          const key = schedules[i].sectionKey
          const set = map.get(key) ?? new Set<string>()
          set.add(tj)
          map.set(key, set)
        }
        if (ti) {
          const key = schedules[j].sectionKey
          const set = map.get(key) ?? new Set<string>()
          set.add(ti)
          map.set(key, set)
        }
      }
    }
    return map
  }, [schedules])

  const effectiveCourses = React.useMemo<Course[]>(() => {
    if (!dept) return []
    // Gom môn từ file: mỗi MMH một dòng; CB giảng dạy = teacher
    const byCode = new Map<string, Course & { _teachers: string[] }>()
    for (const s of dept.sections) {
      const a = getEffectiveAssignment(dept, s)
      let entry = byCode.get(s.code)
      if (!entry) {
        entry = {
          id: s.code,
          code: s.code,
          name: s.courseName,
          leadLecturer: undefined,
          theoryLecturers: [],
          practiceLecturers: [],
          _teachers: [],
        }
        byCode.set(s.code, entry)
      }
      if (a.teacher && !entry._teachers.includes(a.teacher)) {
        entry._teachers.push(a.teacher)
      }
      if (a.teacher && !entry.theoryLecturers.includes(a.teacher)) {
        entry.theoryLecturers.push(a.teacher)
      }
    }
    return [...byCode.values()].map(({ _teachers, ...c }) => ({
      ...c,
      // Cột “Giảng dạy”: người dạy đầu tiên (không còn phụ trách)
      leadLecturer: _teachers[0],
    }))
  }, [dept])

  const workloadByCourse = React.useMemo(() => {
    const result = new Map<string, ReturnType<typeof calculateCourseWorkload>>()
    if (!dept) return result
    for (const course of effectiveCourses) {
      const sections = dept.sections.filter(
        (section) => section.code === course.code
      )
      result.set(
        course.code,
        calculateCourseWorkload(sections, dept.assignments)
      )
    }
    return result
  }, [dept, effectiveCourses])

  const [sectionsOpen, setSectionsOpen] = React.useState(false)
  const [viewing, setViewing] = React.useState<Course | null>(null)

  const conflictCount = conflictByCode.size

  const [renameOpen, setRenameOpen] = React.useState(false)
  const [renaming, setRenaming] = React.useState<Course | null>(null)

  const [visibleCount, setVisibleCount] = React.useState(PAGE_SIZE)
  const sentinelRef = React.useRef<HTMLDivElement>(null)

  /**
   * Đổi bộ lọc → quay lại trang đầu. Điều chỉnh state ngay trong render
   * (pattern chính thức của React cho state phái sinh) thay vì effect, nếu
   * không sẽ có một lượt render hiển thị danh sách cũ với count cũ.
   */
  const pageKey = `${search}|${lecturerFilter}`
  const [prevPageKey, setPrevPageKey] = React.useState(pageKey)
  if (prevPageKey !== pageKey) {
    setPrevPageKey(pageKey)
    setVisibleCount(PAGE_SIZE)
  }

  const openSections = (course: Course) => {
    setViewing(course)
    setSectionsOpen(true)
  }

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return effectiveCourses.filter((c) => {
      const team = [
        c.leadLecturer,
        ...c.theoryLecturers,
        ...c.practiceLecturers,
      ].filter(Boolean) as string[]

      const matchSearch =
        !q ||
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        team.some((n) => n.toLowerCase().includes(q))

      const matchLecturer =
        lecturerFilter === "all" || team.includes(lecturerFilter)

      return matchSearch && matchLecturer
    })
  }, [effectiveCourses, search, lecturerFilter])

  // IntersectionObserver: load thêm khi sentinel vào viewport
  React.useEffect(() => {
    const el = sentinelRef.current
    if (!el) return
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisibleCount((n) => n + PAGE_SIZE)
        }
      },
      { rootMargin: "200px" }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [filtered.length])

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background text-foreground">
      <div
        className={cn(
          pagePad,
          // min-w-0: flex child không tràn ngang; overflow-x-hidden chặn spill page
          "flex min-h-0 min-w-0 flex-1 flex-col gap-4 sm:gap-6"
        )}
      >
        {/* Header */}
        <header className="flex min-w-0 shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <PageBreadcrumb
              items={[
                { label: "Môn học", href: "/courses" },
                ...(dept ? [{ label: dept.name }] : []),
              ]}
            />
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="truncate font-heading text-2xl font-semibold tracking-tight">
                {dept ? `Môn học — ${dept.name}` : "Môn học"}
              </h1>
              <p className="text-sm break-words text-muted-foreground">
                {!hydrated ? (
                  <span>Đang tải môn học&hellip;</span>
                ) : dept ? (
                  <>
                    Từ file{" "}
                    <span className="font-medium text-foreground/80">
                      {dept.fileName}
                    </span>{" "}
                    · {effectiveCourses.length} môn · {dept.sections.length}{" "}
                    nhóm lớp
                  </>
                ) : (
                  <>Chưa có dữ liệu — upload file phân công</>
                )}
              </p>
              {conflictCount > 0 ? (
                <p className="flex items-center gap-1.5 text-xs font-medium text-destructive">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  {conflictCount} môn có nhóm bị trùng lịch (CB giảng dạy /
                  phòng)
                </p>
              ) : null}
            </div>
          </div>
          <PageMenubar
            activePage="courses"
            departments={departments}
            currentDeptId={dept?.id}
          />
        </header>

        {/* Toolbar */}
        <div className="flex min-w-0 shrink-0 flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-center">
          <div data-tour="courses-search" className="w-full max-w-sm min-w-0">
            <SearchField
              value={search}
              onValueChange={setSearch}
              placeholder="Tìm theo mã môn, tên môn, giảng viên…"
              label="Tìm môn học"
            />
          </div>
          <div data-tour="courses-filter-lecturer" className="w-full sm:w-auto">
            <FilterSelect
              value={lecturerFilter}
              onValueChange={setLecturerFilter}
              resetValue="all"
              placeholder="Giảng viên"
              clearLabel="Bỏ lọc theo giảng viên"
              className="sm:w-[240px]"
              contentClassName="max-w-sm"
              items={[
                { label: "Tất cả giảng viên", value: "all" },
                ...roster.map((l) => ({
                  label: formatLecturerWithStaffId(l.name, roster),
                  value: l.name,
                })),
              ]}
            >
              <SelectGroup>
                <SelectItem value="all">Tất cả giảng viên</SelectItem>
              </SelectGroup>
              {groupLecturersByRole(undefined, roster).map((group, index) => (
                <SelectGroup key={group.role}>
                  {index > 0 ? <SelectSeparator /> : null}
                  <SelectLabel>{group.role}</SelectLabel>
                  {group.names.map((name) => {
                    const lecturer = roster.find((l) => l.name === name)
                    return (
                      <SelectItem key={name} value={name}>
                        {lecturer?.staffId ? (
                          <span className="flex w-full items-center justify-between gap-3">
                            <span>{name}</span>
                            <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                              MSCB {lecturer.staffId}
                            </span>
                          </span>
                        ) : (
                          name
                        )}
                      </SelectItem>
                    )
                  })}
                </SelectGroup>
              ))}
            </FilterSelect>
          </div>

          {search.trim() !== "" || lecturerFilter !== "all" ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSearch("")
                setLecturerFilter("all")
              }}
              className="h-10 shrink-0 gap-1.5 rounded-xl px-3 text-sm sm:ml-auto"
            >
              <FilterX className="size-4 opacity-70" />
              Xóa lọc
            </Button>
          ) : null}
        </div>

        {/*
          Table scroll: KHÔNG set overflow-visible lên table-container
          (sẽ phá overflow-x-auto → không cuộn ngang / lệch padding).
        */}
        <div
          data-tour="courses-table"
          className="scrollbar-minimal min-h-0 min-w-0 flex-1 overflow-auto rounded-xl border border-border/70"
        >
          <Table
            containerClassName="overflow-visible"
            className={cn(
              "min-w-[950px] border-separate border-spacing-0",
              "[&_td]:py-2.5 [&_td:first-child]:pl-4 [&_th:first-child]:pl-4",
              "[&_td:last-child]:pr-4 [&_th:last-child]:pr-4"
            )}
          >
            <TableHeader className="sticky top-0 z-20 [&_tr]:border-b-0">
              <TableRow className="hover:bg-transparent">
                <TableHead className="sticky top-0 z-20 w-12 border-b bg-background text-center">
                  #
                </TableHead>
                <TableHead className="sticky top-0 z-20 w-[90px] border-b bg-background">
                  MSMH
                </TableHead>
                <TableHead className="sticky top-0 z-20 min-w-[160px] border-b bg-background">
                  Tên môn học
                </TableHead>
                <TableHead
                  className="sticky top-0 z-20 w-[170px] border-b bg-background text-right"
                  title="Tổng KPI dự kiến của các nhóm thuộc môn. Loại GD có thể là gợi ý; rule kỳ 262 suy luận từ kỳ 261."
                >
                  KPI dự kiến
                </TableHead>
                <TableHead className="sticky top-0 z-20 w-[100px] border-b bg-background text-center">
                  Nhóm lớp
                </TableHead>
                <TableHead className="sticky top-0 z-20 w-[90px] border-b bg-background text-center">
                  Chưa phân công
                </TableHead>
                <TableHead className="sticky top-0 z-20 min-w-[140px] border-b bg-background">
                  CB giảng dạy
                </TableHead>
                <TableHead className="sticky top-0 z-20 hidden min-w-[180px] border-b bg-background lg:table-cell">
                  Lý thuyết
                </TableHead>
                <TableHead className="sticky top-0 z-20 hidden min-w-[180px] border-b bg-background xl:table-cell">
                  Thực hành
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {!hydrated ? (
                <>
                  {Array.from({ length: 8 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell>
                        <Skeleton className="h-3 w-6" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-16 rounded-md" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-48" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="ml-auto h-4 w-24" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-14 rounded-md" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-5 w-12 rounded-full" />
                      </TableCell>
                      <TableCell>
                        <Skeleton className="h-4 w-32" />
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <Skeleton className="h-4 w-36" />
                      </TableCell>
                      <TableCell className="hidden xl:table-cell">
                        <Skeleton className="h-4 w-36" />
                      </TableCell>
                    </TableRow>
                  ))}
                </>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={9}
                    className="h-40 text-center text-muted-foreground"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <BookOpen className="size-5 opacity-40" />
                      <p>Không tìm thấy môn học.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                <>
                  {filtered.slice(0, visibleCount).map((course, index) => {
                    // Mỗi MSMH một dòng riêng — chỉ đếm nhóm của đúng mã đó
                    // (không gộp CO1024 (TN) vào CO1023 như trước)
                    const sectionCount = effectiveSections.filter(
                      (s) => s.code === course.code
                    ).length
                    const unassignedCount = dept
                      ? dept.sections.filter(
                          (s) =>
                            s.code === course.code &&
                            !getEffectiveAssignment(dept, s).teacher
                        ).length
                      : 0
                    const conflict = conflictByCode.get(course.code)
                    const workload = workloadByCourse.get(course.code)

                    return (
                      <TableRow
                        key={course.id}
                        className={cn(sectionCount > 0 && "cursor-pointer")}
                        onClick={() => {
                          if (sectionCount > 0) openSections(course)
                        }}
                      >
                        <TableCell className="text-center font-mono text-xs text-muted-foreground tabular-nums">
                          {index + 1}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant="outline"
                            className="font-mono text-[11px] text-muted-foreground tabular-nums"
                          >
                            {course.code}
                          </Badge>
                        </TableCell>
                        <TableCell className="max-w-[240px] whitespace-normal">
                          <span className="group/name flex items-center gap-1">
                            <span className="font-medium tracking-tight">
                              {course.name}
                            </span>
                            {conflict ? (
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <span
                                      className="inline-flex h-5 shrink-0 items-center gap-1 rounded-4xl bg-destructive/10 px-2 font-mono text-xs text-destructive tabular-nums"
                                      onClick={(e) => e.stopPropagation()}
                                    />
                                  }
                                >
                                  <AlertTriangle className="size-3" />
                                  {conflict.count}
                                </TooltipTrigger>
                                <TooltipContent className="max-w-xs whitespace-pre-line">
                                  {conflict.hint}
                                </TooltipContent>
                              </Tooltip>
                            ) : null}
                            {dept ? (
                              <Tooltip>
                                <TooltipTrigger
                                  render={
                                    <Button
                                      variant="ghost"
                                      size="icon-xs"
                                      className="shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover/name:opacity-100"
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        setRenaming(course)
                                        setRenameOpen(true)
                                      }}
                                      aria-label={`Đổi tên ${course.name}`}
                                    />
                                  }
                                >
                                  <Pencil />
                                </TooltipTrigger>
                                <TooltipContent>Đổi tên môn học</TooltipContent>
                              </Tooltip>
                            ) : null}
                          </span>
                        </TableCell>
                        <TableCell className="text-right">
                          {workload?.hours !== null &&
                          workload?.hours !== undefined ? (
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <span className="cursor-help font-mono text-xs text-foreground tabular-nums" />
                                }
                              >
                                {workload.hours.toFixed(2)} giờ
                                {workload.inferredGroups > 0 ? "*" : ""}
                                {workload.readyGroups < workload.totalGroups
                                  ? ` · ${workload.readyGroups}/${workload.totalGroups} nhóm`
                                  : ""}
                              </TooltipTrigger>
                              <TooltipContent className="max-w-sm whitespace-pre-line">
                                KPI dự kiến toàn môn: tổng các nhóm lớp đã đủ dữ
                                liệu.
                                {workload.inferredGroups > 0
                                  ? `\n${workload.inferredGroups} nhóm đang dùng loại GD gợi ý theo mã nhóm.`
                                  : ""}
                                {workload.readyGroups < workload.totalGroups
                                  ? `\nCòn ${workload.totalGroups - workload.readyGroups} nhóm chưa đủ dữ liệu.`
                                  : ""}
                                {`\nPhiên bản rule: ${workload.ruleVersion}.`}
                              </TooltipContent>
                            </Tooltip>
                          ) : (
                            <Tooltip>
                              <TooltipTrigger
                                render={
                                  <span className="cursor-help text-xs text-amber-700 dark:text-amber-400" />
                                }
                              >
                                Chưa đủ dữ liệu
                              </TooltipTrigger>
                              <TooltipContent className="max-w-sm whitespace-pre-line">
                                {workload?.missing.length
                                  ? workload.missing.join("\n")
                                  : "Mở môn học để chọn loại giảng dạy và chương trình nếu cần."}
                                {"\nMở chi tiết môn để kiểm tra từng nhóm."}
                              </TooltipContent>
                            </Tooltip>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {sectionCount > 0 ? (
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-7 gap-1 rounded-lg px-2 font-mono text-xs text-muted-foreground tabular-nums hover:text-foreground"
                              onClick={(e) => {
                                e.stopPropagation()
                                openSections(course)
                              }}
                            >
                              <CalendarDays className="size-3.5 opacity-60" />
                              {sectionCount} nhóm
                            </Button>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {unassignedCount > 0 ? (
                            <Badge
                              variant="destructive"
                              className="h-5 rounded-4xl bg-destructive/10 px-2 font-mono text-xs text-destructive tabular-nums"
                            >
                              {unassignedCount}
                            </Badge>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="whitespace-normal">
                          {course.leadLecturer ? (
                            <LecturerChip name={course.leadLecturer} />
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden max-w-[280px] whitespace-normal lg:table-cell">
                          {course.theoryLecturers.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {course.theoryLecturers.map((name) => (
                                <LecturerChip key={name} name={name} />
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                        <TableCell className="hidden max-w-[280px] whitespace-normal xl:table-cell">
                          {course.practiceLecturers.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {course.practiceLecturers.map((name) => (
                                <LecturerChip key={name} name={name} />
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">
                              —
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                  {visibleCount < filtered.length ? (
                    <TableRow>
                      <TableCell
                        colSpan={9}
                        className="h-10 py-2 text-center text-xs text-muted-foreground"
                      >
                        <div className="flex items-center justify-center gap-2">
                          <Skeleton className="h-3 w-3 animate-pulse rounded-full" />
                          Đang tải thêm&hellip;
                        </div>
                      </TableCell>
                    </TableRow>
                  ) : null}
                  <TableRow>
                    <TableCell colSpan={9} className="p-0">
                      <div ref={sentinelRef} className="h-px" />
                    </TableCell>
                  </TableRow>
                </>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <CourseRenameDialog
        open={renameOpen}
        onOpenChange={setRenameOpen}
        course={renaming}
        onRename={(code, newName) => {
          if (dept) departmentStore.renameCourse(dept.id, code, newName)
        }}
      />

      <CourseSectionsDialog
        open={sectionsOpen}
        onOpenChange={setSectionsOpen}
        course={viewing}
        sections={
          viewing
            ? effectiveSections.filter((s) => s.code === viewing.code)
            : []
        }
        getAssignment={
          dept
            ? (s) => {
                const src = dept.sections.find(
                  (i) => i.code === s.code && i.group === s.group
                )
                return src
                  ? getEffectiveAssignment(dept, src)
                  : { teacher: undefined }
              }
            : undefined
        }
        onAssign={
          dept
            ? (key, patch) => departmentStore.assign(dept.id, key, patch)
            : undefined
        }
        filterDepartmentId={dept?.id}
        getConflict={(s) => conflictByKey.get(`${s.code}-${s.group}`)}
        getConflictingLecturers={(s) =>
          conflictingLecturersByKey.get(`${s.code}-${s.group}`)
        }
      />
    </div>
  )
}
