"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertTriangle,
  CalendarDays,
  DoorOpen,
  FilterX,
  GraduationCap,
  Info,
  MapPin,
  Users,
} from "lucide-react"

import { FilterSelect } from "@/components/filters/filter-select"
import { SearchField } from "@/components/filters/search-field"
import { PageBreadcrumb } from "@/components/layout/page-breadcrumb"
import { PageMenubar } from "@/components/layout/page-menubar"
import { CouncilEditDialog } from "@/components/councils/council-edit-dialog"
import { CouncilTopicDialog } from "@/components/councils/council-topic-dialog"
import { UploadCouncilButton } from "@/components/import/upload-council-button"
import { pagePad } from "@/components/timetable/layout"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { SelectItem } from "@/components/ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  findCouncilConflicts,
  findSupervisorOverlaps,
  listParticipants,
} from "@/lib/council-conflicts"
import { flattenCouncils, useCouncilBatches } from "@/lib/council-store"
import { useDepartments } from "@/lib/department-store"
import { formatISODateVi, sessionOf } from "@/lib/excel-date"
import { normalizeVi } from "@/lib/vi-text"
import { cn } from "@/lib/utils"
import {
  COUNCIL_KIND_LABEL,
  COUNCIL_KIND_COLOR,
  COUNCIL_KINDS,
  type Council,
  type CouncilKind,
} from "@/types/council"

const ALL = "all"

function CouncilCard({
  council,
  conflictCount,
  conflictHint,
}: {
  council: Council
  conflictCount: number
  conflictHint?: string
}) {
  const people = [council.chair, council.secretary, council.member].filter(
    Boolean
  )
  return (
    <div
      className={cn(
        "flex flex-col gap-2.5 rounded-xl border p-4 transition-colors",
        conflictCount > 0
          ? "border-destructive/40 bg-destructive/5"
          : "border-border/70 hover:bg-accent/30"
      )}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-medium tracking-tight">
            {council.name}
          </h3>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-3 opacity-60" />
              {council.room || "chưa có phòng"}
            </span>
            {council.campus ? <span>· {council.campus}</span> : null}
            <span>· {council.startTime}</span>
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <CouncilEditDialog council={council} />
          {conflictCount > 0 ? (
            <Tooltip>
              <TooltipTrigger
                render={
                  <span className="inline-flex h-5 shrink-0 items-center gap-1 rounded-4xl bg-destructive/10 px-2 font-mono text-xs text-destructive tabular-nums" />
                }
              >
                <AlertTriangle className="size-3" />
                {conflictCount}
              </TooltipTrigger>
              <TooltipContent className="max-w-sm whitespace-pre-line">
                {conflictHint}
              </TooltipContent>
            </Tooltip>
          ) : null}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="outline" className={`text-[11px] ${COUNCIL_KIND_COLOR[council.kind]}`}>
          {COUNCIL_KIND_LABEL[council.kind]}
        </Badge>
        <CouncilTopicDialog council={council} />
        {council.major ? (
          <span className="truncate text-[11px] text-muted-foreground">
            {council.major}
          </span>
        ) : null}
      </div>

      {people.length > 0 ? (
        <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
          {council.chair ? (
            <PersonRow
              label="Chủ tịch"
              name={council.chair.display}
              id={council.chair.staffId}
            />
          ) : null}
          {council.secretary ? (
            <PersonRow
              label="Thư ký"
              name={council.secretary.display}
              id={council.secretary.staffId}
            />
          ) : null}
          {council.member ? (
            <PersonRow
              label="Uỷ viên"
              name={council.member.display}
              id={council.member.staffId}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function PersonRow({
  label,
  name,
  id,
}: {
  label: string
  name: string
  id: string
}) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="w-14 shrink-0 text-[11px] opacity-70">{label}</span>
      <Link
        href={`/councils/${id}`}
        className="truncate hover:text-foreground hover:underline"
      >
        {name}
      </Link>
    </span>
  )
}

export function CouncilsView() {
  const { batches, hydrated } = useCouncilBatches()
  const { departments } = useDepartments()

  const [search, setSearch] = React.useState("")
  const [kind, setKind] = React.useState<CouncilKind | typeof ALL>(ALL)
  const [campus, setCampus] = React.useState<string>(ALL)

  /** Số bộ lọc đang bật — quyết định có hiện nút «Xóa lọc» hay không */
  const activeFilterCount = [
    search.trim() !== "",
    kind !== ALL,
    campus !== ALL,
  ].filter(Boolean).length

  const clearFilters = () => {
    setSearch("")
    setKind(ALL)
    setCampus(ALL)
  }

  const councils = React.useMemo(() => flattenCouncils(batches), [batches])

  const conflictIndex = React.useMemo(
    () => findCouncilConflicts(councils),
    [councils]
  )
  const supervisorOverlaps = React.useMemo(
    () => findSupervisorOverlaps(councils),
    [councils]
  )
  const participants = React.useMemo(
    () => listParticipants(councils),
    [councils]
  )

  const campuses = React.useMemo(
    () => [...new Set(councils.map((c) => c.campus).filter(Boolean))].sort(),
    [councils]
  )

  const filtered = React.useMemo(() => {
    const q = normalizeVi(search.trim())
    return councils.filter((c) => {
      if (kind !== ALL && c.kind !== kind) return false
      if (campus !== ALL && c.campus !== campus) return false
      if (!q) return true
      // Tìm cả trong tên hội đồng, phòng, ngành, tên người và tên đề tài
      const hay = [
        c.name,
        c.room,
        c.major,
        c.chair?.display,
        c.secretary?.display,
        c.member?.display,
        ...c.topics.map((t) => t.title),
        ...c.topics.flatMap((t) => t.students.map((s) => s.name)),
      ]
        .filter(Boolean)
        .join(" ")
      return normalizeVi(hay).includes(q)
    })
  }, [councils, search, kind, campus])

  /** Nhóm theo ngày rồi theo buổi — đúng cách người ta đọc một lịch bảo vệ */
  const byDate = React.useMemo(() => {
    const map = new Map<string, Council[]>()
    for (const c of filtered) {
      const list = map.get(c.date)
      if (list) list.push(c)
      else map.set(c.date, [c])
    }
    return [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))
  }, [filtered])

  const topicCount = councils.reduce((n, c) => n + c.topics.length, 0)

  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <div className={cn(pagePad, "flex min-h-0 flex-1 flex-col gap-4")}>
        <header className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex min-w-0 flex-col gap-2">
            <PageBreadcrumb items={[{ label: "Lịch hội đồng" }]} />
            <div className="flex flex-col gap-1">
              <h1 className="font-heading text-2xl font-semibold tracking-tight">
                Lịch hội đồng bảo vệ
              </h1>
              <p className="text-sm text-muted-foreground">
                {!hydrated ? (
                  <span>Đang tải&hellip;</span>
                ) : councils.length === 0 ? (
                  <>Chưa có dữ liệu — nhập file lịch hội đồng (.xlsx)</>
                ) : (
                  <>
                    {councils.length} hội đồng · {topicCount} đề tài ·{" "}
                    {participants.length} cán bộ tham gia
                  </>
                )}
              </p>
              {conflictIndex.conflicts.length > 0 ? (
                <p className="flex items-center gap-1.5 text-xs font-medium text-destructive">
                  <AlertTriangle className="size-3.5 shrink-0" />
                  {conflictIndex.conflicts.length} trường hợp cán bộ bị xếp
                  trùng giờ
                  {conflictIndex.counts.error > 0
                    ? ` (${conflictIndex.counts.error} ca khác cơ sở)`
                    : ""}
                </p>
              ) : null}
              {supervisorOverlaps.length > 0 ? (
                <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Info className="size-3.5 shrink-0" />
                  {supervisorOverlaps.length} trường hợp GVHD có sinh viên bảo
                  vệ cùng lúc ở nhiều phòng (không bắt buộc dự)
                </p>
              ) : null}
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <UploadCouncilButton className="rounded-xl border border-border/80" />
            <PageMenubar activePage="councils" departments={departments} />
          </div>
        </header>

        {councils.length === 0 && hydrated ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 text-muted-foreground">
            <GraduationCap className="size-8 opacity-40" />
            <p className="text-sm">Chưa có lịch hội đồng nào.</p>
            <p className="max-w-md text-center text-xs">
              Nhập file Excel «Lịch HĐ ĐATN-ĐACN-ĐAMH». App đọc cột theo tên
              header nên thứ tự cột trong file không quan trọng. Cần mật khẩu
              quản trị khi nhập.
            </p>
            <UploadCouncilButton className="rounded-xl border border-border/80" />
          </div>
        ) : (
          <>
            {/* Bộ lọc */}
            <div className="flex shrink-0 flex-col gap-3 border-b border-border/60 pb-4 sm:flex-row sm:items-center">
              <div className="relative w-full max-w-sm min-w-0">
                <SearchField
                  value={search}
                  onValueChange={setSearch}
                  placeholder="Tìm hội đồng, phòng, cán bộ, đề tài, sinh viên…"
                  label="Tìm trong lịch hội đồng"
                />
              </div>

              <FilterSelect
                value={kind}
                onValueChange={(v) => setKind(v as CouncilKind | typeof ALL)}
                resetValue={ALL}
                placeholder="Loại đồ án"
                clearLabel="Bỏ lọc theo loại đồ án"
                className="sm:w-[200px]"
                items={[
                  { label: "Tất cả loại", value: ALL },
                  ...COUNCIL_KINDS.map((k) => ({
                    label: COUNCIL_KIND_LABEL[k],
                    value: k,
                  })),
                ]}
              >
                <SelectItem value={ALL}>Tất cả loại</SelectItem>
                {COUNCIL_KINDS.map((k) => (
                  <SelectItem key={k} value={k}>
                    {COUNCIL_KIND_LABEL[k]}
                  </SelectItem>
                ))}
              </FilterSelect>

              {campuses.length > 1 ? (
                <FilterSelect
                  value={campus}
                  onValueChange={setCampus}
                  resetValue={ALL}
                  placeholder="Cơ sở"
                  clearLabel="Bỏ lọc theo cơ sở"
                  className="sm:w-[160px]"
                  items={[
                    { label: "Tất cả cơ sở", value: ALL },
                    ...campuses.map((c) => ({ label: c, value: c })),
                  ]}
                >
                  <SelectItem value={ALL}>Tất cả cơ sở</SelectItem>
                  {campuses.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </FilterSelect>
              ) : null}

              <div className="flex shrink-0 items-center gap-2 sm:ml-auto">
                {activeFilterCount > 0 ? (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={clearFilters}
                    className="h-10 gap-1.5 rounded-xl px-3 text-sm"
                  >
                    <FilterX className="size-4 opacity-70" />
                    Xóa lọc
                    <Badge
                      variant="secondary"
                      className="ml-0.5 font-mono text-[11px] tabular-nums"
                    >
                      {activeFilterCount}
                    </Badge>
                  </Button>
                ) : null}
                <Link
                  href="/councils/staff"
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-border/80 px-3 text-sm transition-colors hover:bg-accent/40"
                >
                  <Users className="size-4 opacity-70" />
                  Lịch theo cán bộ
                </Link>
              </div>
            </div>

            {/* Danh sách theo ngày */}
            <div className="scrollbar-minimal min-h-0 flex-1 overflow-y-auto pb-6">
              {byDate.length === 0 ? (
                <div className="flex h-40 flex-col items-center justify-center gap-2 text-muted-foreground">
                  <DoorOpen className="size-5 opacity-40" />
                  <p className="text-sm">Không có hội đồng nào khớp bộ lọc.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-6">
                  {byDate.map(([date, list]) => (
                    <section key={date} className="flex flex-col gap-3">
                      <h2 className="sticky top-0 z-10 flex items-center gap-2 bg-background py-1 text-sm font-semibold tracking-tight">
                        <CalendarDays className="size-4 opacity-60" />
                        {formatISODateVi(date)}
                        <Badge
                          variant="secondary"
                          className="font-mono text-[11px] tabular-nums"
                        >
                          {list.length} HĐ
                        </Badge>
                      </h2>
                      {(["Sáng", "Chiều"] as const).map((session) => {
                        const inSession = list.filter(
                          (c) => sessionOf(c.startTime) === session
                        )
                        if (inSession.length === 0) return null
                        return (
                          <div key={session} className="flex flex-col gap-2">
                            <p className="text-xs font-medium text-muted-foreground">
                              {session}
                            </p>
                            <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                              {inSession.map((c, i) => {
                                const cs =
                                  conflictIndex.byCouncilId.get(c.id) ?? []
                                return (
                                  <CouncilCard
                                    key={`${c.id}-${i}`}
                                    council={c}
                                    conflictCount={cs.length}
                                    conflictHint={cs
                                      .map((x) => x.title)
                                      .join("\n")}
                                  />
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                    </section>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
