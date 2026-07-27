import { Skeleton } from "@/components/ui/skeleton"
import { pagePad, sectionGap } from "@/components/timetable/layout"
import { cn } from "@/lib/utils"

/** Khung xám mô phỏng grid thời khóa biểu khi đang tải */
export function TimetableSkeleton() {
  // [cột, top %, height %] các block giả
  const blocks: Array<[number, number, number]> = [
    [0, 8, 22], [0, 55, 18],
    [1, 12, 30], [1, 60, 25],
    [2, 20, 18], [2, 48, 30],
    [3, 6, 25], [3, 65, 20],
    [4, 15, 35],
    [5, 10, 20], [5, 45, 28],
    [6, 30, 22],
  ]

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-background">
      {/* Day header */}
      <div className="grid h-11 shrink-0 grid-cols-[3.5rem_repeat(7,1fr)] border-b border-border">
        <div className="border-r border-border/70" />
        {Array.from({ length: 7 }).map((_, i) => (
          <div
            key={i}
            className="flex items-center justify-center border-r border-border/70 last:border-r-0"
          >
            <Skeleton className="h-3.5 w-12" />
          </div>
        ))}
      </div>
      {/* Body */}
      <div className="grid min-h-0 flex-1 grid-cols-[3.5rem_repeat(7,1fr)]">
        {/* Period column */}
        <div className="flex flex-col border-r border-border/70">
          {Array.from({ length: 12 }).map((_, i) => (
            <div
              key={i}
              className="flex flex-1 flex-col items-end justify-center gap-1 border-b border-border/50 pr-2 last:border-b-0"
            >
              <Skeleton className="h-2.5 w-8" />
              <Skeleton className="h-2 w-10" />
            </div>
          ))}
        </div>
        {Array.from({ length: 7 }).map((_, col) => (
          <div
            key={col}
            className="relative border-r border-border/70 last:border-r-0"
          >
            {blocks
              .filter(([c]) => c === col)
              .map(([, top, height], i) => (
                <Skeleton
                  key={i}
                  className="absolute right-1 left-1 rounded-2xl"
                  style={{ top: `${top}%`, height: `${height}%` }}
                />
              ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/** Skeleton nguyên trang timetable (header + toolbar + grid) */
export function TimetablePageSkeleton() {
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col", sectionGap)}>
        {/* Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-7 w-40" />
            <p className="text-sm text-muted-foreground">
              Đang tải thời khóa biểu&hellip;
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-28 rounded-lg" />
            <Skeleton className="h-8 w-24 rounded-lg" />
            <Skeleton className="h-8 w-24 rounded-lg" />
          </div>
        </div>
        {/* Toolbar */}
        <div className="flex items-center gap-4 border-b border-border/60 pb-4">
          <Skeleton className="h-10 w-full max-w-sm rounded-xl" />
          <Skeleton className="hidden h-10 w-[180px] rounded-xl md:block" />
          <Skeleton className="hidden h-10 w-[160px] rounded-xl md:block" />
          <Skeleton className="hidden h-10 w-[130px] rounded-xl md:block" />
        </div>
        {/* Grid */}
        <div className="min-h-0 flex-1 overflow-hidden">
          <TimetableSkeleton />
        </div>
      </div>
    </div>
  )
}

// ── Card-level skeletons (export cho inline loading) ────────────────

/** Skeleton DeptCard — trang /courses overview (icon + tên khoa + file + badges + link) */
export function DeptCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/70 p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-muted/40">
          <Skeleton className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-1 h-3 w-44" />
        </div>
      </div>
      <div className="flex gap-1.5">
        <Skeleton className="h-5 w-14 rounded-md" />
        <Skeleton className="h-5 w-20 rounded-md" />
        <Skeleton className="h-5 w-24 rounded-md" />
        <Skeleton className="h-5 w-12 rounded-md" />
      </div>
      <div className="flex items-center gap-1.5">
        <Skeleton className="h-3 w-3" />
        <Skeleton className="h-3 w-28" />
      </div>
    </div>
  )
}

/** Skeleton DeptCard cho trang /departments (icon + tên + file + badges + 2 nút) */
export function DepartmentCardSkeleton() {
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border/80 p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="mt-1 h-3 w-48" />
        </div>
      </div>
      <div className="flex gap-1.5">
        <Skeleton className="h-5 w-14 rounded-md" />
        <Skeleton className="h-5 w-20 rounded-md" />
        <Skeleton className="h-5 w-28 rounded-md" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-9 flex-1 rounded-xl" />
        <Skeleton className="h-9 flex-1 rounded-xl" />
      </div>
    </div>
  )
}

/** Skeleton card khoa — trang /lecturers overview (icon + tên + thống kê) */
export function LecturerDeptCardSkeleton() {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border/70 p-5">
      <div className="flex items-center gap-3">
        <span className="flex size-9 items-center justify-center rounded-lg bg-muted/40">
          <Skeleton className="size-4.5" />
        </span>
        <div className="min-w-0 flex-1">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="mt-1 h-3 w-20" />
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-5 w-14 rounded-md" />
        <Skeleton className="h-5 w-18 rounded-md" />
      </div>
    </div>
  )
}

/** Skeleton dòng giảng viên — trang /lecturers/[dept] (avatar + tên + vai trò + MSCB) */
export function LecturerRowSkeleton() {
  return (
    <div className="flex items-center gap-6 border-b border-border/50 px-4 py-3">
      <Skeleton className="size-7 rounded-full" />
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-5 w-20 rounded-md" />
      <Skeleton className="hidden h-4 w-32 lg:block" />
      <Skeleton className="ml-auto h-4 w-16" />
    </div>
  )
}

/** Skeleton card hội đồng — mô phỏng CouncilCard */
function CouncilCardSkeleton() {
  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-border/70 p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-4 w-40" />
          <div className="mt-1 flex items-center gap-2">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-3 w-10" />
            <Skeleton className="h-3 w-12" />
          </div>
        </div>
      </div>
      <div className="flex gap-1.5">
        <Skeleton className="h-5 w-16 rounded-md" />
        <Skeleton className="h-5 w-14 rounded-md" />
        <Skeleton className="h-5 w-20 rounded-md" />
      </div>
      <div className="flex flex-col gap-1">
        <Skeleton className="h-3 w-48" />
        <Skeleton className="h-3 w-44" />
        <Skeleton className="h-3 w-36" />
      </div>
    </div>
  )
}

/** Skeleton trang /councils — danh sách hội đồng theo ngày */
export function CouncilPageSkeleton() {
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col gap-4")}>
        {/* Header */}
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="h-7 w-44" />
            <p className="text-sm text-muted-foreground">
              Đang tải lịch hội đồng&hellip;
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-10 w-36 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-xl" />
          </div>
        </div>
        {/* Filter bar */}
        <div className="flex items-center gap-3 border-b border-border/60 pb-4">
          <Skeleton className="h-10 w-full max-w-sm rounded-xl" />
          <Skeleton className="h-10 w-[200px] rounded-xl" />
          <Skeleton className="h-10 w-[160px] rounded-xl" />
          <Skeleton className="ml-auto h-10 w-36 rounded-xl" />
        </div>
        {/* Date sections */}
        <div className="scrollbar-minimal min-h-0 flex-1 overflow-y-auto pb-6">
          <div className="flex flex-col gap-6">
            {[0, 1].map((s) => (
              <section key={s} className="flex flex-col gap-3">
                <div className="flex items-center gap-2 py-1">
                  <Skeleton className="h-4 w-4" />
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-5 w-10 rounded-md" />
                </div>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  <CouncilCardSkeleton />
                  <CouncilCardSkeleton />
                  <CouncilCardSkeleton />
                </div>
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Skeleton card cán bộ — mô phỏng card trong CouncilPeopleView */
function StaffCardSkeleton() {
  return (
    <div className="flex flex-col gap-2 rounded-xl border border-border/70 p-4">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="mt-1 h-3 w-20" />
        </div>
      </div>
      <div className="flex gap-1.5">
        <Skeleton className="h-5 w-12 rounded-md" />
        <Skeleton className="h-5 w-14 rounded-md" />
        <Skeleton className="h-5 w-16 rounded-md" />
      </div>
    </div>
  )
}

/** Skeleton trang /councils/staff — danh sách cán bộ */
export function CouncilStaffPageSkeleton() {
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col gap-4")}>
        {/* Header */}
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-7 w-40" />
            <p className="text-sm text-muted-foreground">
              Đang tải danh sách cán bộ&hellip;
            </p>
          </div>
          <Skeleton className="h-10 w-32 rounded-xl" />
        </div>
        {/* Search */}
        <Skeleton className="h-10 max-w-sm shrink-0 rounded-xl" />
        {/* Staff grid */}
        <div className="scrollbar-minimal min-h-0 flex-1 overflow-y-auto pb-6">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 9 }).map((_, i) => (
              <StaffCardSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Skeleton trang /councils/[staffId] — lịch cá nhân */
export function CouncilPersonPageSkeleton() {
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col gap-4")}>
        {/* Header */}
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <div className="flex items-center gap-1.5">
              <Skeleton className="h-3 w-24" />
              <Skeleton className="h-3 w-1.5" />
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-3 w-1.5" />
              <Skeleton className="h-3 w-16" />
            </div>
            <Skeleton className="h-7 w-48" />
            <p className="text-sm text-muted-foreground">
              Đang tải lịch cá nhân&hellip;
            </p>
          </div>
          <Skeleton className="h-10 w-32 rounded-xl" />
        </div>
        {/* Schedule entries */}
        <div className="scrollbar-minimal min-h-0 flex-1 overflow-y-auto pb-6">
          <div className="flex flex-col gap-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="flex flex-col gap-2 rounded-xl border border-border/70 p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Skeleton className="h-4 w-4" />
                      <Skeleton className="h-4 w-40" />
                    </div>
                    <Skeleton className="mt-1.5 h-4 w-36" />
                    <div className="mt-1 flex items-center gap-1.5">
                      <Skeleton className="h-3 w-3" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <Skeleton className="h-5 w-16 rounded-md" />
                    <Skeleton className="h-5 w-14 rounded-md" />
                  </div>
                </div>
                <div className="flex gap-1.5">
                  <Skeleton className="h-5 w-14 rounded-md" />
                  <Skeleton className="h-5 w-16 rounded-md" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

/** Skeleton trang /courses overview — grid card khoa */
export function CoursesOverviewPageSkeleton() {
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col gap-6")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-7 w-28" />
            <p className="text-sm text-muted-foreground">
              Đang tải danh sách môn học&hellip;
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-10 w-36 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-xl" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <DeptCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  )
}

/** Skeleton trang /lecturers overview — grid card khoa giảng viên */
export function LecturersOverviewPageSkeleton() {
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col gap-6")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-32" />
            <p className="text-sm text-muted-foreground">
              Đang tải danh sách giảng viên&hellip;
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-10 w-36 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-xl" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <LecturerDeptCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  )
}

/** Skeleton trang /departments — grid card khoa */
export function DepartmentsPageSkeleton() {
  return (
    <div className="flex min-h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex flex-1 flex-col gap-6")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <Skeleton className="h-4 w-36" />
            <Skeleton className="h-7 w-44" />
            <p className="text-sm text-muted-foreground">
              Đang tải danh sách khoa&hellip;
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-10 w-36 rounded-xl" />
            <Skeleton className="h-10 w-32 rounded-xl" />
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <DepartmentCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  )
}

/** Skeleton trang dạng bảng (Môn học / Giảng viên chi tiết) */
export function TablePageSkeleton() {
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col gap-6")}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-col gap-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-36" />
            <p className="text-sm text-muted-foreground">
              Đang tải dữ liệu&hellip;
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-28 rounded-lg" />
            <Skeleton className="h-9 w-36 rounded-xl" />
          </div>
        </div>
        <div className="flex items-center gap-3 border-b border-border/60 pb-4">
          <Skeleton className="h-10 w-full max-w-sm rounded-xl" />
          <Skeleton className="h-10 w-[200px] rounded-xl" />
        </div>
        <div className="min-h-0 flex-1 overflow-hidden rounded-xl border border-border/70">
          <div className="flex h-10 items-center gap-6 border-b border-border bg-background px-4">
            {[8, 16, 40, 20, 32].map((w, i) => (
              <Skeleton key={i} className="h-3" style={{ width: w * 4 }} />
            ))}
          </div>
          <div className="flex flex-col">
            {Array.from({ length: 10 }).map((_, i) => (
              <div
                key={i}
                className="flex items-center gap-6 border-b border-border/50 px-4 py-3"
              >
                <Skeleton className="size-7 rounded-full" />
                <Skeleton className="h-4 w-44" />
                <Skeleton className="h-5 w-24 rounded-md" />
                <Skeleton className="hidden h-4 w-40 lg:block" />
                <Skeleton className="ml-auto h-4 w-16" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
