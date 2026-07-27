"use client"

import * as React from "react"
import {
  AlertTriangle,
  Clock,
  Copy,
  GraduationCap,
  MapPin,
  Pencil,
} from "lucide-react"

import { appToast } from "@/lib/app-toast"
import { DAYS, getPeriodRangeLabel } from "@/data/timetable-constants"
import { getLecturerColor } from "@/lib/lecturer-colors"
import {
  formatLecturerWithStaffId,
  getStaffIdByName,
} from "@/lib/lecturer-staff"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import { cn } from "@/lib/utils"
import type { Schedule } from "@/types/timetable"

/** Tooltip text trên card — neo sát text (w-fit), không theo full width card */
function InfoTooltip({
  label,
  children,
  className,
  side = "right",
}: {
  label: string
  children: React.ReactNode
  className?: string
  side?: "top" | "bottom" | "left" | "right"
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        delay={300}
        render={
          <span
            className={cn(
              // w-fit: anchor đúng bề ngang nội dung → tooltip không bị đẩy xa
              "inline-flex w-fit max-w-full min-w-0",
              className
            )}
          />
        }
      >
        {children}
      </TooltipTrigger>
      <TooltipContent
        side={side}
        // Cách text một chút, căn giữa theo trục dọc
        sideOffset={12}
        align="center"
        className="max-w-xs text-left text-balance whitespace-normal"
      >
        {label}
      </TooltipContent>
    </Tooltip>
  )
}

/** Một dòng người phụ trách / giảng dạy — kèm MSCB (mã số cán bộ) */
function PersonLine({
  icon: Icon,
  label,
  name,
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  name?: string
}) {
  if (!name) {
    return (
      <InfoTooltip label={`${label}: chưa phân công`}>
        <span className="inline-flex max-w-full items-center gap-1.5 text-[13px] text-muted-foreground/60">
          <Icon className="size-3.5 shrink-0 opacity-50" />
          <span className="truncate text-muted-foreground/70 italic">
            Chưa phân công
          </span>
        </span>
      </InfoTooltip>
    )
  }
  const color = getLecturerColor(name)
  const staffId = getStaffIdByName(name)
  const tooltip = `${label}: ${formatLecturerWithStaffId(name)}`
  return (
    <InfoTooltip label={tooltip}>
      <span className="inline-flex max-w-full items-center gap-1.5 text-[13px] text-muted-foreground">
        <Icon className={cn("size-3.5 shrink-0", color.text)} />
        <span className="flex min-w-0 items-baseline gap-1.5">
          <span className={cn("truncate font-medium", color.text)}>{name}</span>
          {staffId ? (
            <span
              className={cn(
                "shrink-0 font-mono text-[10px] tabular-nums opacity-70",
                color.text
              )}
            >
              MSCB {staffId}
            </span>
          ) : null}
        </span>
      </span>
    </InfoTooltip>
  )
}

type TimetableCardProps = {
  schedule: Schedule
  span?: number
  style?: React.CSSProperties
  className?: string
  selected?: boolean
  /** Trùng lịch (GV / phòng) */
  hasConflict?: boolean
  conflictHint?: string
  onClick?: () => void
  onPeriodHoverChange?: (range: { start: number; end: number } | null) => void
}

export function TimetableCard({
  schedule,
  span = 3,
  style,
  className,
  selected = false,
  hasConflict = false,
  conflictHint,
  onClick,
  onPeriodHoverChange,
}: TimetableCardProps) {
  const [expanded, setExpanded] = React.useState(false)
  const canExpand = span <= 2
  const isExpanded = canExpand && expanded

  // Collapsed density by period count
  const isSingle = span === 1 && !isExpanded
  const isDouble = span === 2 && !isExpanded

  const timeRange = getPeriodRangeLabel(
    schedule.startPeriod,
    schedule.endPeriod
  )
  const lecturerColor = getLecturerColor(schedule.lecturer)
  const lecturerStaffId = getStaffIdByName(schedule.lecturer)

  /** Nhãn cho trình đọc màn hình: "Thứ 3, 07:00 — 09:00" */
  const dayAndTime = `${
    DAYS.find((d) => d.day === schedule.day)?.label ?? ""
  }, ${timeRange}`

  const codeGroupLabel = `${schedule.courseCode} · ${schedule.className}`
  const weeksLabel = `Tuần ${schedule.weeks}`
  const teacherLabel = schedule.teacher
    ? formatLecturerWithStaffId(schedule.teacher)
    : formatLecturerWithStaffId(schedule.lecturer)

  const setHover = (active: boolean) => {
    if (canExpand) setExpanded(active)
    if (active) {
      onPeriodHoverChange?.({
        start: schedule.startPeriod,
        end: schedule.endPeriod,
      })
    } else {
      onPeriodHoverChange?.(null)
    }
  }

  const layoutStyle: React.CSSProperties = isExpanded
    ? {
        ...style,
        height: "auto",
        minHeight:
          typeof style?.height === "string" || typeof style?.height === "number"
            ? style.height
            : undefined,
        zIndex: 40,
      }
    : (style ?? {})

  const openLabel = `${schedule.courseName} — nhóm ${schedule.className}, ${dayAndTime}. Mở chi tiết.`

  return (
    /*
     * Vỏ ngoài là `article` (không tương tác). Hành vi "bấm để mở" nằm ở một
     * <button> phủ toàn card bên dưới nội dung, còn các nút thao tác là
     * <button> thật nằm trên. Trước đây vỏ ngoài mang role="button" nhưng
     * lại chứa button con — HTML/ARIA không cho phép lồng như vậy, trình đọc
     * màn hình đọc sai và thứ tự tab bị rối.
     */
    <article
      data-timetable-card=""
      onClick={onClick}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onFocus={() => setHover(true)}
      onBlur={() => setHover(false)}
      style={layoutStyle}
      className={cn(
        "group absolute z-10 cursor-pointer text-left select-none",
        "transition-all duration-150 ease-out",
        isExpanded ? "z-40 overflow-visible" : "overflow-hidden hover:z-30",
        "hover:-translate-y-px",
        "focus-within:z-40",
        className
      )}
    >
      <div
        className={cn(
          "relative flex h-full min-h-0 flex-col overflow-hidden rounded-2xl",
          isExpanded && "h-auto min-h-full overflow-visible",
          "border border-border/80 bg-background p-2.5 shadow-none lg:p-3 xl:p-4",
          "transition-all duration-150 ease-out",
          "group-hover:border-foreground/20 group-hover:shadow-sm",
          "has-[button:focus-visible]:ring-2 has-[button:focus-visible]:ring-ring/40",
          selected && "border-foreground/30 ring-1 ring-foreground/10",
          hasConflict &&
            "border-destructive/50 ring-1 ring-destructive/25 group-hover:border-destructive/70"
        )}
      >
        {/*
          Điểm dừng tab + nhãn cho trình đọc màn hình, phủ toàn card và nằm
          DƯỚI nội dung (z-0) nên không chặn tooltip. Không gắn onClick:
          Enter/Space kích hoạt button sinh sự kiện click, sự kiện đó nổi
          bọt lên <article> — tránh gọi `onClick` hai lần.
        */}
        <button
          type="button"
          aria-label={openLabel}
          tabIndex={0}
          className="absolute inset-0 z-0 rounded-2xl outline-none"
        />

        {hasConflict ? (
          <Tooltip>
            <TooltipTrigger
              render={
                <span className="absolute top-2 right-2 z-10 flex size-5 items-center justify-center rounded-full bg-destructive/15 text-destructive" />
              }
            >
              <AlertTriangle className="size-3" aria-label="Trùng lịch" />
            </TooltipTrigger>
            <TooltipContent className="max-w-xs whitespace-pre-line">
              {conflictHint || "Trùng lịch"}
            </TooltipContent>
          </Tooltip>
        ) : null}
        <div
          data-export-exclude="true"
          className={cn(
            "absolute top-2 z-20 flex items-center gap-0.5",
            // Tránh đè icon cảnh báo bên phải
            hasConflict ? "right-8" : "right-2",
            "opacity-0 transition-opacity duration-150 ease-out",
            "group-hover:opacity-100 group-focus-visible:opacity-100",
            (isSingle || isDouble) && "hidden group-hover:flex"
          )}
        >
          {/*
            Bỏ nút "Xem chi tiết" trùng chức năng với vùng bấm chính và với
            nút "Phân công" — cả ba trước đây gọi cùng một `onClick`.
          */}
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="bg-background/90"
                  // Không cần onClick riêng — click nổi bọt lên <article>
                  aria-label={`Phân công cán bộ cho nhóm ${schedule.className}`}
                />
              }
            >
              <Pencil />
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={12} align="center">
              Phân công cán bộ
            </TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger
              render={
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="bg-background/90"
                  onClick={(e) => {
                    // Không để nổi bọt lên <article> (sẽ mở dialog chi tiết)
                    e.stopPropagation()
                    void navigator.clipboard?.writeText(
                      `${schedule.courseCode} ${schedule.courseName}`
                    )
                    appToast.success("Đã copy", schedule.courseCode)
                  }}
                  aria-label={`Copy mã và tên môn ${schedule.courseCode}`}
                />
              }
            >
              <Copy />
            </TooltipTrigger>
            <TooltipContent side="right" sideOffset={12} align="center">
              Copy mã + tên môn
            </TooltipContent>
          </Tooltip>
        </div>

        {/* Shared padding + type scale with 3–4 period cards */}
        <div
          className={cn(
            // z-10: nằm trên nút phủ toàn card để tooltip vẫn hover được
            "relative z-10 flex min-h-0 flex-1 flex-col gap-1.5",
            !isExpanded && "overflow-hidden",
            (isSingle || isDouble) && "justify-center"
          )}
        >
          {/* Tên môn */}
          <InfoTooltip label={schedule.courseName}>
            <p
              className={cn(
                "w-fit max-w-full font-semibold tracking-tight text-foreground",
                "text-sm leading-snug xl:text-base",
                isSingle
                  ? hasConflict
                    ? "truncate pr-7"
                    : "truncate pr-0"
                  : hasConflict
                    ? "line-clamp-2 pr-7"
                    : "line-clamp-2 pr-2"
              )}
            >
              {schedule.courseName}
            </p>
          </InfoTooltip>

          {/* 2 tiết: mã môn • L0x + giảng viên */}
          {isDouble && (
            <>
              <InfoTooltip label={codeGroupLabel}>
                <span className="inline-flex max-w-full flex-wrap items-center gap-1.5">
                  <Badge
                    variant="outline"
                    className="h-5 border-border/70 font-mono text-[11px] font-medium text-muted-foreground tabular-nums"
                  >
                    {schedule.courseCode}
                  </Badge>
                  <span className="text-[11px] text-border">•</span>
                  <Badge
                    variant="secondary"
                    className="h-5 font-mono text-[11px] font-medium tabular-nums"
                  >
                    {schedule.className}
                  </Badge>
                </span>
              </InfoTooltip>
              <InfoTooltip
                label={
                  schedule.lecturer !== "Chưa phân công"
                    ? `${teacherLabel} · ${schedule.room}`
                    : "Chưa phân công CB giảng dạy"
                }
              >
                <span className="inline-flex max-w-full items-center gap-1.5 text-[13px] text-muted-foreground">
                  <GraduationCap
                    className={cn("size-3.5 shrink-0", lecturerColor.text)}
                  />
                  <span className="flex min-w-0 items-baseline gap-1.5">
                    <span
                      className={cn("truncate font-medium", lecturerColor.text)}
                    >
                      {schedule.lecturer}
                    </span>
                    {lecturerStaffId ? (
                      <span
                        className={cn(
                          "shrink-0 font-mono text-[10px] tabular-nums opacity-70",
                          lecturerColor.text
                        )}
                      >
                        MSCB {lecturerStaffId}
                      </span>
                    ) : null}
                  </span>
                  {schedule.room ? (
                    <>
                      <span className="text-border">·</span>
                      <MapPin className="size-3 shrink-0 opacity-50" />
                      <span className="truncate text-[12px] text-muted-foreground">
                        {schedule.room}
                      </span>
                    </>
                  ) : null}
                </span>
              </InfoTooltip>
            </>
          )}

          {/* ≥3 tiết / expand: full — grouped layout */}
          {!isSingle && !isDouble && (
            <>
              <InfoTooltip label={codeGroupLabel}>
                <span className="inline-flex max-w-full flex-wrap items-center gap-1.5">
                  <Badge
                    variant="outline"
                    className="h-5 border-border/70 font-mono text-[11px] font-medium text-muted-foreground tabular-nums"
                  >
                    {schedule.courseCode}
                  </Badge>
                  <span className="text-[11px] text-border">•</span>
                  <Badge
                    variant="secondary"
                    className="h-5 font-mono text-[11px] font-medium tabular-nums"
                  >
                    {schedule.className}
                  </Badge>
                  <span className="text-[11px] text-border">·</span>
                  <Badge
                    variant="outline"
                    className="h-5 border-border/70 font-mono text-[10px] text-muted-foreground tabular-nums"
                  >
                    {weeksLabel}
                  </Badge>
                </span>
              </InfoTooltip>

              <div className="mt-0.5 flex flex-col items-start gap-0.5">
                <PersonLine
                  icon={GraduationCap}
                  label="Cán bộ giảng dạy"
                  name={schedule.teacher || schedule.lecturer}
                />
                <InfoTooltip label={`${schedule.room} · ${timeRange}`}>
                  <span className="inline-flex max-w-full items-center gap-1.5 text-[13px] text-muted-foreground">
                    <MapPin className="size-3.5 shrink-0 opacity-60" />
                    <span className="truncate">{schedule.room}</span>
                    <span className="text-border">·</span>
                    <Clock className="size-3 shrink-0 opacity-60" />
                    <span className="truncate font-mono text-xs tabular-nums">
                      {timeRange}
                    </span>
                  </span>
                </InfoTooltip>
              </div>
            </>
          )}
        </div>
      </div>
    </article>
  )
}
