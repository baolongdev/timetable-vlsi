"use client"

import * as React from "react"
import Link from "next/link"
import { useParams } from "next/navigation"
import {
  AlertTriangle,
  CalendarDays,
  GraduationCap,
  Info,
  MapPin,
  Users,
} from "lucide-react"

import { SearchField } from "@/components/filters/search-field"
import { PageBreadcrumb } from "@/components/layout/page-breadcrumb"
import { PageMenubar } from "@/components/layout/page-menubar"
import { pagePad } from "@/components/timetable/layout"
import { Badge } from "@/components/ui/badge"
import {
  councilsForStaff,
  findCouncilConflicts,
  findSupervisorOverlaps,
  listParticipants,
} from "@/lib/council-conflicts"
import { flattenCouncils, useCouncilBatches } from "@/lib/council-store"
import { useDepartments } from "@/lib/department-store"
import { formatISODateVi } from "@/lib/excel-date"
import { useLecturers } from "@/lib/lecturer-store"
import { normalizeVi } from "@/lib/vi-text"
import { cn } from "@/lib/utils"
import { COUNCIL_KIND_LABEL, COUNCIL_KIND_COLOR, type CouncilRole } from "@/types/council"

const ROLE_TONE: Record<CouncilRole, string> = {
  "Chủ tịch": "bg-primary/10 text-primary border-primary/20",
  "Thư ký": "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20",
  "Uỷ viên":
    "bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/20",
  "Phản biện":
    "bg-amber-500/10 text-amber-700 dark:text-amber-500 border-amber-500/20",
  "Hướng dẫn": "bg-muted text-muted-foreground border-border/70",
}

function RoleBadge({ role }: { role: CouncilRole }) {
  return (
    <Badge
      variant="outline"
      className={cn("text-[11px] font-medium", ROLE_TONE[role])}
    >
      {role}
    </Badge>
  )
}

/** Danh sách cán bộ có mặt trong lịch — trang `/councils/staff` */
export function CouncilPeopleView() {
  const { batches, hydrated } = useCouncilBatches()
  const { departments } = useDepartments()
  const [search, setSearch] = React.useState("")

  const councils = React.useMemo(() => flattenCouncils(batches), [batches])
  const people = React.useMemo(() => listParticipants(councils), [councils])
  const conflictIndex = React.useMemo(
    () => findCouncilConflicts(councils),
    [councils]
  )

  const filtered = React.useMemo(() => {
    const q = normalizeVi(search.trim())
    if (!q) return people
    return people.filter(
      (p) => normalizeVi(p.display).includes(q) || p.staffId.includes(q)
    )
  }, [people, search])

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col gap-4")}>
        <header className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <PageBreadcrumb
              items={[
                { label: "Lịch hội đồng", href: "/councils" },
                { label: "Theo cán bộ" },
              ]}
            />
            <h1 className="font-heading text-2xl font-semibold tracking-tight">
              Lịch theo cán bộ
            </h1>
            <p className="text-sm text-muted-foreground">
              {hydrated ? (
                <>{people.length} cán bộ có tên trong lịch bảo vệ</>
              ) : (
                <span>Đang tải&hellip;</span>
              )}
            </p>
          </div>
          <PageMenubar activePage="councils" departments={departments} />
        </header>

        <SearchField
          value={search}
          onValueChange={setSearch}
          placeholder="Tìm theo tên hoặc MSCB…"
          label="Tìm cán bộ trong lịch hội đồng"
          className="max-w-sm shrink-0"
        />

        <div className="scrollbar-minimal min-h-0 flex-1 overflow-y-auto pb-6">
          {filtered.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2 text-muted-foreground">
              <Users className="size-5 opacity-40" />
              <p className="text-sm">Không tìm thấy cán bộ nào.</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {filtered.map((p) => {
                const conflicts = conflictIndex.byStaffId.get(p.staffId) ?? []
                return (
                  <Link
                    key={p.staffId}
                    href={`/councils/${p.staffId}`}
                    className={cn(
                      "group flex flex-col gap-2 rounded-xl border p-4 transition-colors",
                      conflicts.length > 0
                        ? "border-destructive/40 bg-destructive/5"
                        : "border-border/70 hover:bg-accent/40"
                    )}
                  >
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <h2 className="truncate text-sm font-medium tracking-tight group-hover:text-primary">
                          {p.display}
                        </h2>
                        <p className="font-mono text-[11px] text-muted-foreground tabular-nums">
                          MSCB {p.staffId}
                        </p>
                      </div>
                      {conflicts.length > 0 ? (
                        <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-4xl bg-destructive/10 px-2 font-mono text-xs text-destructive tabular-nums">
                          <AlertTriangle className="size-3" />
                          {conflicts.length}
                        </span>
                      ) : null}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Badge
                        variant="secondary"
                        className="font-mono text-[11px] tabular-nums"
                      >
                        {p.councilCount} buổi
                      </Badge>
                      {p.roles.map((r) => (
                        <RoleBadge key={r} role={r} />
                      ))}
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

/** Lịch của MỘT cán bộ — trang `/councils/[staffId]` */
export function CouncilPersonView() {
  const params = useParams<{ staffId?: string }>()
  const staffId = params.staffId ?? ""

  const { batches, hydrated } = useCouncilBatches()
  const { departments } = useDepartments()
  const { lecturers } = useLecturers()

  const councils = React.useMemo(() => flattenCouncils(batches), [batches])
  const entries = React.useMemo(
    () => councilsForStaff(councils, staffId),
    [councils, staffId]
  )
  const conflictIndex = React.useMemo(
    () => findCouncilConflicts(councils),
    [councils]
  )
  const myConflicts = React.useMemo(
    () => conflictIndex.byStaffId.get(staffId) ?? [],
    [conflictIndex, staffId]
  )
  const myOverlaps = React.useMemo(
    () => findSupervisorOverlaps(councils).filter((o) => o.staffId === staffId),
    [councils, staffId]
  )

  const display =
    entries[0] &&
    [
      entries[0].council.chair,
      entries[0].council.secretary,
      entries[0].council.member,
      ...entries[0].council.topics.flatMap((t) => [
        t.reviewer,
        ...t.supervisors,
      ]),
    ].find((p) => p?.staffId === staffId)?.display

  /** Nối sang roster giảng viên đang có trong app — cùng khoá MSCB */
  const inRoster = lecturers.find((l) => l.staffId === staffId)

  /** Đánh dấu buổi nào nằm trong một ca trùng */
  const conflictSlots = React.useMemo(
    () => new Set(myConflicts.map((c) => `${c.date}|${c.startTime}`)),
    [myConflicts]
  )

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col gap-4")}>
        <header className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <PageBreadcrumb
              items={[
                { label: "Lịch hội đồng", href: "/councils" },
                { label: "Theo cán bộ", href: "/councils/staff" },
                { label: display ?? `MSCB ${staffId}` },
              ]}
            />
            <div className="flex flex-col gap-1">
              <h1 className="truncate font-heading text-2xl font-semibold tracking-tight">
                {display ?? `MSCB ${staffId}`}
              </h1>
              <p className="text-sm text-muted-foreground">
                {!hydrated ? (
                  <span>Đang tải&hellip;</span>
                ) : (
                  <>
                    MSCB {staffId} · {entries.length} buổi bảo vệ
                    {inRoster?.departmentId
                      ? ` · bộ môn ${inRoster.departmentId.toUpperCase()}`
                      : ""}
                  </>
                )}
              </p>
              {myConflicts.length > 0 ? (
                <p className="flex items-center gap-1.5 text-xs font-medium text-destructive">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  {myConflicts.length} lần bị xếp trùng giờ
                </p>
              ) : null}
            </div>
          </div>
          <PageMenubar activePage="councils" departments={departments} />
        </header>

        <div className="scrollbar-minimal min-h-0 flex-1 overflow-y-auto pb-6">
          {hydrated && entries.length === 0 ? (
            <div className="flex h-40 flex-col items-center justify-center gap-2 text-muted-foreground">
              <GraduationCap className="size-5 opacity-40" />
              <p className="text-sm">
                Không có buổi bảo vệ nào cho MSCB {staffId}.
              </p>
              <Link
                href="/councils/staff"
                className="text-xs underline hover:text-foreground"
              >
                Xem danh sách cán bộ
              </Link>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              {/* Cảnh báo trùng, đặt lên đầu vì đó là thứ người ta cần biết ngay */}
              {myConflicts.map((c, i) => (
                <div
                  key={`${c.date}-${c.startTime}-${i}`}
                  className="rounded-xl border border-destructive/30 bg-destructive/5 p-4"
                >
                  <p className="flex items-center gap-2 text-sm font-medium text-destructive">
                    <AlertTriangle className="size-4 shrink-0" />
                    {c.title}
                  </p>
                  <pre className="mt-2 font-sans text-xs leading-relaxed whitespace-pre-wrap text-muted-foreground">
                    {c.message}
                  </pre>
                </div>
              ))}

              {myOverlaps.map((o, i) => (
                <div
                  key={`ov-${i}`}
                  className="rounded-xl border border-border/70 bg-muted/30 p-4"
                >
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Info className="size-4 shrink-0 opacity-70" />
                    Có sinh viên bảo vệ cùng lúc ở {o.councils.length} phòng —{" "}
                    {formatISODateVi(o.date)} lúc {o.startTime}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {o.councils.map((c) => `${c.name} (${c.room})`).join(" · ")}
                    . Vai hướng dẫn không bắt buộc dự.
                  </p>
                </div>
              ))}

              {/* Lịch */}
              <div className="flex flex-col gap-3">
                {entries.map(({ council, roles }) => {
                  const clash = conflictSlots.has(
                    `${council.date}|${council.startTime}`
                  )
                  return (
                    <div
                      key={council.id}
                      className={cn(
                        "flex flex-col gap-2 rounded-xl border p-4",
                        clash
                          ? "border-destructive/40 bg-destructive/5"
                          : "border-border/70"
                      )}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex items-center gap-2 text-sm font-medium tracking-tight">
                            <CalendarDays className="size-4 shrink-0 opacity-60" />
                            {formatISODateVi(council.date)} ·{" "}
                            {council.startTime}
                          </p>
                          <p className="mt-0.5 truncate text-sm">
                            {council.name}
                          </p>
                          <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
                            <MapPin className="size-3 opacity-60" />
                            {council.room || "chưa có phòng"}
                            {council.campus ? ` · ${council.campus}` : ""}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          {roles.map((r) => (
                            <RoleBadge key={r} role={r} />
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge variant="outline" className={`text-[11px] ${COUNCIL_KIND_COLOR[council.kind]}`}>
                          {COUNCIL_KIND_LABEL[council.kind]}
                        </Badge>
                        <Badge
                          variant="secondary"
                          className="font-mono text-[11px] tabular-nums"
                        >
                          {council.topics.length} đề tài
                        </Badge>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
