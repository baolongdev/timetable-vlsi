"use client"

import * as React from "react"
import { useParams } from "next/navigation"
import {
  ArrowRightLeft,
  FilterX,
  Pencil,
  Plus,
  Trash2,
  UserRound,
} from "lucide-react"

import { LecturerDeleteDialog } from "@/components/lecturers/lecturer-delete-dialog"
import { LecturerFormDialog } from "@/components/lecturers/lecturer-form-dialog"
import { FilterSelect } from "@/components/filters/filter-select"
import { SearchField } from "@/components/filters/search-field"
import { PageBreadcrumb } from "@/components/layout/page-breadcrumb"
import { PageMenubar } from "@/components/layout/page-menubar"
import { pagePad } from "@/components/timetable/layout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { SelectGroup, SelectItem } from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { useDepartments } from "@/lib/department-store"
import { getLecturerColor } from "@/lib/lecturer-colors"
import { lecturerStore, useLecturers } from "@/lib/lecturer-store"
import { getInitials } from "@/lib/person-color"
import { getEffectiveAssignment } from "@/lib/schedule-builder"
import { calculateLecturerWorkload } from "@/lib/teaching-workload"
import { cn } from "@/lib/utils"
import { slugifyVi, teacherKey } from "@/lib/vi-text"
import {
  LECTURER_ROLES,
  type Lecturer,
  type LecturerRole,
} from "@/types/lecturer"

function roleBadgeVariant(
  role: LecturerRole
): "default" | "secondary" | "outline" {
  if (role === "Tổ trưởng" || role === "Tổ phó") return "default"
  if (role === "Phó khoa") return "secondary"
  return "outline"
}

export function LecturersView() {
  const { lecturers } = useLecturers()
  const { departments } = useDepartments()
  const params = useParams<{ dept?: string }>()
  const deptParam = params.dept ?? null
  const isUnassigned = deptParam === "unassigned"
  const isGuestOnly = deptParam === "guest-only"

  const dept = React.useMemo(
    () =>
      isUnassigned || isGuestOnly
        ? null
        : (departments.find(
            (d) =>
              d.id === deptParam ||
              d.routeAliases?.includes(deptParam ?? "") ||
              slugifyVi(d.name, "khoa") === deptParam
          ) ??
          departments[0] ??
          null),
    [departments, deptParam, isUnassigned, isGuestOnly]
  )

  // BK 262 names the semester-2 timetable, not a home/guest department.
  const isBk262Timetable = Boolean(
    dept && (dept.id === "bk-262" || slugifyVi(dept.name, "khoa") === "bk-262")
  )

  const timetableTeacherKeys = React.useMemo(() => {
    if (!dept || !isBk262Timetable) return new Set<string>()
    return new Set(
      dept.sections
        .map((section) => getEffectiveAssignment(dept, section).teacher)
        .filter((teacher): teacher is string => Boolean(teacher?.trim()))
        .map((teacher) => teacherKey(teacher))
    )
  }, [dept, isBk262Timetable])

  const deptLecturers = React.useMemo(() => {
    if (isUnassigned) return lecturers.filter((l) => !l.departmentId)
    if (isGuestOnly)
      return lecturers.filter(
        (l) =>
          !l.departmentId &&
          l.guestDepartmentIds &&
          l.guestDepartmentIds.length > 0
      )
    // Người có lớp trong lịch HOẶC đã được gán vào sheet này — không được
    // làm mất người thuộc tổ (vd. tổ trưởng) chỉ vì chưa có nhóm lớp nào.
    if (isBk262Timetable && dept)
      return lecturers.filter(
        (l) =>
          timetableTeacherKeys.has(teacherKey(l.name)) ||
          l.departmentId === dept.id ||
          l.guestDepartmentIds?.includes(dept.id)
      )
    if (!dept) return lecturers
    return lecturers.filter(
      (l) =>
        l.departmentId === dept.id || l.guestDepartmentIds?.includes(dept.id)
    )
  }, [
    lecturers,
    dept,
    isUnassigned,
    isGuestOnly,
    isBk262Timetable,
    timetableTeacherKeys,
  ])

  const pageTitle = isGuestOnly
    ? "Chỉ thỉnh giảng"
    : isUnassigned
      ? "Chưa phân bộ môn"
      : dept
        ? `Giảng viên — ${dept.name}`
        : "Giảng viên"

  const pageSubtitle = isGuestOnly
    ? `${deptLecturers.length} giảng viên thỉnh giảng, không thuộc bộ môn nào`
    : isUnassigned
      ? `${deptLecturers.length} giảng viên chưa chọn khoa`
      : `${deptLecturers.length} giảng viên${dept ? ` · ${dept.name}` : ""}`

  const [search, setSearch] = React.useState("")
  const [roleFilter, setRoleFilter] = React.useState<string>("all")

  const [formOpen, setFormOpen] = React.useState(false)
  const [editing, setEditing] = React.useState<Lecturer | null>(null)

  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [deleting, setDeleting] = React.useState<Lecturer | null>(null)

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase()
    return deptLecturers.filter((l) => {
      const matchSearch =
        !q ||
        l.name.toLowerCase().includes(q) ||
        l.role.toLowerCase().includes(q) ||
        (l.email?.toLowerCase().includes(q) ?? false) ||
        (l.staffId?.toLowerCase().includes(q) ?? false)
      const matchRole = roleFilter === "all" || l.role === roleFilter
      return matchSearch && matchRole
    })
  }, [deptLecturers, search, roleFilter])

  const workloadByLecturer = React.useMemo(() => {
    const result = new Map<
      string,
      ReturnType<typeof calculateLecturerWorkload>
    >()
    const scope = dept ? [dept] : departments
    for (const lecturer of deptLecturers) {
      const parts = scope.map((department) =>
        calculateLecturerWorkload(
          department.sections,
          department.assignments,
          lecturer.name
        )
      )
      const readyGroups = parts.reduce((sum, part) => sum + part.readyGroups, 0)
      const totalGroups = parts.reduce((sum, part) => sum + part.totalGroups, 0)
      const inferredGroups = parts.reduce(
        (sum, part) => sum + part.inferredGroups,
        0
      )
      const knownHours = parts.reduce((sum, part) => sum + (part.hours ?? 0), 0)
      result.set(lecturer.id, {
        hours: totalGroups === 0 ? 0 : readyGroups > 0 ? knownHours : null,
        readyGroups,
        totalGroups,
        inferredGroups,
        missing: [...new Set(parts.flatMap((part) => part.missing))],
        ruleVersion: parts[0]?.ruleVersion ?? "—",
      })
    }
    return result
  }, [dept, departments, deptLecturers])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (lecturer: Lecturer) => {
    setEditing(lecturer)
    setFormOpen(true)
  }

  const openDelete = (lecturer: Lecturer) => {
    setDeleting(lecturer)
    setDeleteOpen(true)
  }

  const handleSubmit = (data: Omit<Lecturer, "id"> & { id?: string }) => {
    lecturerStore.upsert(data)
  }

  const handleDelete = () => {
    if (!deleting) return
    lecturerStore.remove(deleting.id)
    setDeleting(null)
  }

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col gap-6")}>
        {/* Header */}
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
          <div className="flex min-w-0 flex-col gap-2">
            <PageBreadcrumb
              items={[
                { label: "Giảng viên", href: "/lecturers" },
                ...(dept
                  ? [{ label: dept.name }]
                  : isGuestOnly
                    ? [{ label: "Chỉ thỉnh giảng" }]
                    : isUnassigned
                      ? [{ label: "Chưa phân khoa" }]
                      : []),
              ]}
            />
            <div className="flex min-w-0 flex-col gap-1">
              <h1 className="truncate font-heading text-2xl font-semibold tracking-tight">
                {pageTitle}
              </h1>
              <p className="text-sm text-muted-foreground">{pageSubtitle}</p>
            </div>
          </div>
          <PageMenubar
            activePage="lecturers"
            departments={departments}
            currentDeptId={
              isGuestOnly
                ? "guest-only"
                : isUnassigned
                  ? "unassigned"
                  : dept?.id
            }
            unassignedCount={
              isUnassigned
                ? lecturers.filter((l) => !l.departmentId).length
                : undefined
            }
            guestOnlyCount={
              isGuestOnly
                ? lecturers.filter(
                    (l) =>
                      !l.departmentId &&
                      l.guestDepartmentIds &&
                      l.guestDepartmentIds.length > 0
                  ).length
                : undefined
            }
            actionSlot={
              <Button
                data-tour="lecturers-add"
                className="ml-1 shrink-0 rounded-xl"
                onClick={openCreate}
              >
                <Plus data-icon="inline-start" />
                Thêm giảng viên
              </Button>
            }
          />
        </header>

        {/* Toolbar */}
        <div className="flex flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-center">
          <div data-tour="lecturers-search" className="w-full max-w-sm">
            <SearchField
              value={search}
              onValueChange={setSearch}
              placeholder="Tìm theo tên, vai trò…"
              label="Tìm giảng viên"
            />
          </div>
          <div data-tour="lecturers-filter-role" className="w-full sm:w-auto">
            <FilterSelect
              value={roleFilter}
              onValueChange={setRoleFilter}
              resetValue="all"
              placeholder="Vai trò"
              clearLabel="Bỏ lọc theo vai trò"
              className="sm:w-[180px]"
              alignItemWithTrigger
              items={[
                { label: "Tất cả vai trò", value: "all" },
                ...LECTURER_ROLES.map((r) => ({ label: r, value: r })),
              ]}
            >
              <SelectGroup>
                <SelectItem value="all">Tất cả vai trò</SelectItem>
                {LECTURER_ROLES.map((role) => (
                  <SelectItem key={role} value={role}>
                    {role}
                  </SelectItem>
                ))}
              </SelectGroup>
            </FilterSelect>
          </div>

          {search.trim() !== "" || roleFilter !== "all" ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                setSearch("")
                setRoleFilter("all")
              }}
              className="h-10 shrink-0 gap-1.5 rounded-xl px-3 text-sm sm:ml-auto"
            >
              <FilterX className="size-4 opacity-70" />
              Xóa lọc
            </Button>
          ) : null}
        </div>

        {/* Table */}
        <div
          data-tour="lecturers-table"
          className={cn(
            "scrollbar-minimal min-h-0 flex-1 overflow-auto rounded-xl border border-border/70",
            "[&_[data-slot=table-container]]:overflow-visible"
          )}
        >
          <Table
            className={cn(
              "[&_td]:py-2.5 [&_td:first-child]:pl-4 [&_th:first-child]:pl-4",
              "[&_td:last-child]:pr-4 [&_th:last-child]:pr-4"
            )}
          >
            <TableHeader className="sticky top-0 z-10 bg-background shadow-[0_1px_0_0_var(--border)] [&_tr]:border-b-0">
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-12 text-center">#</TableHead>
                <TableHead className="hidden w-[80px] sm:table-cell">
                  MSCB
                </TableHead>
                <TableHead>Họ và tên</TableHead>
                <TableHead className="w-[140px]">Vai trò</TableHead>
                <TableHead
                  className="w-[140px] text-right"
                  title="Tổng KPI dự kiến từ các nhóm đã phân công cho giảng viên trong thời khóa biểu đang xem."
                >
                  KPI dự kiến
                </TableHead>
                <TableHead
                  className="hidden w-[200px] lg:table-cell"
                  title="Bộ môn khác nơi giảng viên có phân công thỉnh giảng; không phải học kỳ hoặc tên thời khóa biểu."
                >
                  Bộ môn thỉnh giảng
                </TableHead>
                {!dept ? (
                  <TableHead className="hidden md:table-cell">Khoa</TableHead>
                ) : null}
                <TableHead className="hidden md:table-cell">Email</TableHead>
                <TableHead className="hidden lg:table-cell">
                  Điện thoại
                </TableHead>
                <TableHead className="w-[100px] text-right">Thao tác</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={dept ? 9 : 10}
                    className="h-40 text-center text-muted-foreground"
                  >
                    <div className="flex flex-col items-center gap-2">
                      <UserRound className="size-5 opacity-40" />
                      <p>Không tìm thấy giảng viên.</p>
                    </div>
                  </TableCell>
                </TableRow>
              ) : (
                filtered.map((lecturer, index) => {
                  const deptName = departments.find(
                    (d) => d.id === lecturer.departmentId
                  )?.name
                  const workload = workloadByLecturer.get(lecturer.id)
                  return (
                    <TableRow key={lecturer.id}>
                      <TableCell className="text-center font-mono text-xs text-muted-foreground tabular-nums">
                        {index + 1}
                      </TableCell>
                      <TableCell className="hidden font-mono text-xs text-muted-foreground tabular-nums sm:table-cell">
                        {lecturer.staffId ?? "—"}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          {(() => {
                            const color = getLecturerColor(lecturer.name)
                            return (
                              <span
                                className={cn(
                                  "flex size-7 shrink-0 items-center justify-center rounded-full border text-[11px] font-semibold",
                                  color.bg,
                                  color.text,
                                  color.border
                                )}
                                aria-hidden
                              >
                                {getInitials(lecturer.name)}
                              </span>
                            )
                          })()}
                          <div className="flex min-w-0 flex-col gap-0.5">
                            <span className="font-medium tracking-tight">
                              {lecturer.name}
                            </span>
                            {lecturer.note ? (
                              <span className="line-clamp-1 text-xs text-muted-foreground">
                                {lecturer.note}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge
                          variant={roleBadgeVariant(lecturer.role)}
                          className="font-normal"
                        >
                          {lecturer.role}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <Tooltip>
                          <TooltipTrigger
                            render={
                              <span className="cursor-help font-mono text-xs tabular-nums" />
                            }
                          >
                            {workload?.hours === null ||
                            workload?.hours === undefined
                              ? "Chưa đủ dữ liệu"
                              : `${workload.hours.toFixed(2)} giờ${workload.inferredGroups ? "*" : ""}`}
                          </TooltipTrigger>
                          <TooltipContent className="max-w-sm whitespace-pre-line">
                            {workload?.totalGroups === 0
                              ? "Chưa có nhóm lớp được phân công trong thời khóa biểu này."
                              : `Tổng KPI từ ${workload?.readyGroups}/${workload?.totalGroups} nhóm được phân công.`}
                            {workload?.inferredGroups
                              ? `\n${workload.inferredGroups} nhóm dùng giá trị gợi ý (Loại GD theo tên môn, CTĐT theo mã môn) — xác nhận trong trang Môn học.`
                              : ""}
                            {workload?.missing.length
                              ? `\nChưa tính đủ: ${workload.missing.join(", ")}.`
                              : ""}
                            {`\nRule ${workload?.ruleVersion}; đây là số dự kiến.`}
                          </TooltipContent>
                        </Tooltip>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {lecturer.guestDepartmentIds?.filter(
                          (gId) => !isBk262Timetable || gId !== dept?.id
                        ).length > 0 ? (
                          <div className="flex flex-wrap gap-1">
                            {lecturer.guestDepartmentIds
                              .filter(
                                (gId) => !isBk262Timetable || gId !== dept?.id
                              )
                              .map((gId) => {
                                const gDept = departments.find(
                                  (d) => d.id === gId
                                )
                                return gDept ? (
                                  <Badge
                                    key={gId}
                                    variant="outline"
                                    className="gap-1 text-[10px] font-normal text-amber-600"
                                  >
                                    <ArrowRightLeft className="size-2.5" />
                                    {gDept.name}
                                  </Badge>
                                ) : null
                              })}
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">
                            —
                          </span>
                        )}
                      </TableCell>
                      {!dept ? (
                        <TableCell className="hidden text-muted-foreground md:table-cell">
                          {deptName ?? (
                            <span className="text-xs italic">—</span>
                          )}
                        </TableCell>
                      ) : null}
                      <TableCell className="hidden text-muted-foreground md:table-cell">
                        {lecturer.email ?? "—"}
                      </TableCell>
                      <TableCell className="hidden font-mono text-xs text-muted-foreground tabular-nums lg:table-cell">
                        {lecturer.phone ?? "—"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-0.5">
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => openEdit(lecturer)}
                                  aria-label={`Sửa ${lecturer.name}`}
                                />
                              }
                            >
                              <Pencil />
                            </TooltipTrigger>
                            <TooltipContent>Sửa thông tin</TooltipContent>
                          </Tooltip>
                          <Tooltip>
                            <TooltipTrigger
                              render={
                                <Button
                                  variant="ghost"
                                  size="icon-sm"
                                  onClick={() => openDelete(lecturer)}
                                  aria-label={`Xóa ${lecturer.name}`}
                                  className="text-muted-foreground hover:text-destructive"
                                />
                              }
                            >
                              <Trash2 />
                            </TooltipTrigger>
                            <TooltipContent>Xóa giảng viên</TooltipContent>
                          </Tooltip>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <LecturerFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        lecturer={editing}
        defaultDepartmentId={isBk262Timetable ? undefined : dept?.id}
        onSubmit={handleSubmit}
      />

      <LecturerDeleteDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        lecturer={deleting}
        onConfirm={handleDelete}
      />
    </div>
  )
}
