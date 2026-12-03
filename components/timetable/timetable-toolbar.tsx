"use client"

import * as React from "react"
import { ChevronLeft, ChevronRight, EyeOff, Filter } from "lucide-react"

import { SearchField } from "@/components/filters/search-field"

import { controlGap } from "@/components/timetable/layout"
import type { TimetableScrollState } from "@/components/timetable/timetable-grid"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuCheckboxItem,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip"
import {
  formatLecturerWithStaffId,
  getStaffIdByName,
  groupLecturersByRole,
} from "@/lib/lecturer-staff"
import { useLecturers } from "@/lib/lecturer-store"
import { groupRoomsByBuilding } from "@/lib/room-groups"
import { defaultTimetableFilters } from "@/lib/schedule-filters"
import { cn } from "@/lib/utils"
import { formatSectionLanguage, type SectionLanguage } from "@/types/section"
import type { TimetableFilters } from "@/types/timetable"

type SelectOption = { label: string; value: string }

type TimetableToolbarProps = {
  filters: TimetableFilters
  lecturers: string[]
  courses: string[]
  rooms: string[]
  /** Ngôn ngữ có mặt trong dữ liệu — ẩn bộ lọc nếu chỉ có một */
  languages: SectionLanguage[]
  searchInputRef?: React.RefObject<HTMLInputElement | null>
  onFiltersChange: (filters: TimetableFilters) => void
  /** Nút cuộn ngang lưới TKB (desktop) */
  scrollState?: TimetableScrollState
  onScrollByViewport?: (direction: 1 | -1) => void
  hiddenCourses: string[]
  onToggleCourseVisibility: (course: string) => void
  onShowAllCourses: () => void
}

export function TimetableToolbar({
  filters,
  lecturers,
  courses,
  rooms,
  languages,
  searchInputRef,
  onFiltersChange,
  scrollState,
  onScrollByViewport,
  hiddenCourses,
  onToggleCourseVisibility,
  onShowAllCourses,
}: TimetableToolbarProps) {
  const activeFilterCount = [
    filters.lecturer !== "all" && filters.lecturer,
    filters.course !== "all" && filters.course,
    filters.room !== "all" && filters.room,
    filters.language !== "all" && filters.language,
    filters.search.trim(),
  ].filter(Boolean).length

  const update = (partial: Partial<TimetableFilters>) => {
    onFiltersChange({ ...filters, ...partial })
  }

  const clearAll = () => onFiltersChange(defaultTimetableFilters())

  /** Chỉ một ngôn ngữ trong khoa → bộ lọc vô nghĩa, không hiện */
  const showLanguageFilter = languages.length > 1

  const { lecturers: roster } = useLecturers()

  // Base UI Select: items = [{ label, value }, …] (docs base-nova)
  const courseItems = React.useMemo<SelectOption[]>(
    () => [
      { label: "Tất cả môn học", value: "all" },
      ...courses.map((name) => ({ label: name, value: name })),
    ],
    [courses]
  )
  // value = tên (để filter), label = tên · MSCB xxxx; UI group theo vai trò
  const lecturerRoleGroups = React.useMemo(
    () => groupLecturersByRole(lecturers, roster),
    [lecturers, roster]
  )
  const lecturerItems = React.useMemo<SelectOption[]>(
    () => [
      { label: "Tất cả giảng viên", value: "all" },
      ...lecturers.map((name) => ({
        label: formatLecturerWithStaffId(name, roster),
        value: name,
      })),
    ],
    [lecturers, roster]
  )
  const roomItems = React.useMemo<SelectOption[]>(
    () => [
      { label: "Tất cả phòng", value: "all" },
      ...rooms.map((name) => ({ label: name, value: name })),
    ],
    [rooms]
  )
  // Nhãn dài trong bộ lọc ("Tiếng Việt (V)"), mã ngắn "V" giữ cho bảng
  const languageItems = React.useMemo<SelectOption[]>(
    () => [
      { label: "Tất cả ngôn ngữ", value: "all" },
      ...languages.map((l) => ({ label: formatSectionLanguage(l), value: l })),
    ],
    [languages]
  )
  // Nhóm theo tòa: A4, B1, B10, C5…
  const roomBuildingGroups = React.useMemo(
    () => groupRoomsByBuilding(rooms),
    [rooms]
  )

  const showScrollControls = Boolean(onScrollByViewport)

  return (
    <div className="border-b border-border/60 bg-background pb-4">
      <div
        className={cn("flex flex-col lg:flex-row lg:items-center", controlGap)}
      >
        <div
          data-tour="search"
          className="w-full max-w-sm transition-all duration-150 focus-within:max-w-md"
        >
          <SearchField
            inputRef={searchInputRef}
            value={filters.search}
            onValueChange={(v) => update({ search: v })}
            placeholder="Tìm môn học, mã môn, giảng viên…"
            label="Tìm trong thời khóa biểu"
            inputClassName="border-border/80 bg-background text-sm transition-all duration-150 focus-visible:border-foreground/20"
          />
        </div>

        <div
          className={cn(
            "flex min-w-0 flex-1 flex-wrap items-center",
            controlGap
          )}
        >
          <div
            data-tour="filters"
            className={cn("hidden items-center md:flex", controlGap)}
          >
            <div data-tour="filter-course">
              <Select
                value={filters.course}
                onValueChange={(value) => update({ course: value ?? "all" })}
                items={courseItems}
              >
                <SelectTrigger className="h-10 w-[min(100%,17.5rem)] max-w-[20rem] min-w-[14rem] rounded-xl border-border/80 shadow-none sm:w-[18rem]">
                  <SelectValue placeholder="Môn học" />
                </SelectTrigger>
                <SelectContent
                  alignItemWithTrigger={false}
                  // Rộng hơn trigger — hiện đủ "CO1023 — Hệ thống số (TN)"
                  className="w-[min(calc(100vw-2rem),28rem)] max-w-[28rem] min-w-[18rem]"
                >
                  <SelectGroup>
                    {courseItems.map((item) => (
                      <SelectItem
                        key={item.value}
                        value={item.value}
                        className="h-auto min-h-8 items-start py-1.5 whitespace-normal *:[span]:leading-snug *:[span]:whitespace-normal"
                      >
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
            </div>

            <div data-tour="filter-lecturer">
              <Select
                value={filters.lecturer}
                onValueChange={(value) => update({ lecturer: value ?? "all" })}
                items={lecturerItems}
              >
                <SelectTrigger className="h-10 w-[220px] rounded-xl border-border/80 shadow-none">
                  <SelectValue placeholder="Giảng viên" />
                </SelectTrigger>
                <SelectContent
                  alignItemWithTrigger={false}
                  className="max-w-sm min-w-(--anchor-width)"
                >
                  <SelectGroup>
                    <SelectItem value="all">Tất cả giảng viên</SelectItem>
                  </SelectGroup>
                  {lecturerRoleGroups.map((group, index) => (
                    <SelectGroup key={group.role}>
                      {index > 0 ? <SelectSeparator /> : null}
                      <SelectLabel>{group.role}</SelectLabel>
                      {group.names.map((name) => {
                        const staffId = getStaffIdByName(name, roster)
                        return (
                          <SelectItem key={name} value={name}>
                            {staffId ? (
                              <span className="flex w-full items-center justify-between gap-3">
                                <span>{name}</span>
                                <span className="font-mono text-[11px] text-muted-foreground tabular-nums">
                                  MSCB {staffId}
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
                </SelectContent>
              </Select>
            </div>

            <div data-tour="filter-room">
              <Select
                value={filters.room}
                onValueChange={(value) => update({ room: value ?? "all" })}
                items={roomItems}
              >
                <SelectTrigger className="h-10 w-[140px] rounded-xl border-border/80 shadow-none">
                  <SelectValue placeholder="Phòng" />
                </SelectTrigger>
                <SelectContent
                  alignItemWithTrigger={false}
                  className="max-w-xs min-w-(--anchor-width)"
                >
                  <SelectGroup>
                    <SelectItem value="all">Tất cả phòng</SelectItem>
                  </SelectGroup>
                  {roomBuildingGroups.map((group, index) => (
                    <SelectGroup key={group.building}>
                      {index > 0 ? <SelectSeparator /> : null}
                      <SelectLabel>Tòa {group.building}</SelectLabel>
                      {group.rooms.map((room) => (
                        <SelectItem key={room} value={room}>
                          {room}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {showLanguageFilter ? (
              <div data-tour="filter-language">
                <Select
                  value={filters.language}
                  onValueChange={(value) =>
                    update({ language: value ?? "all" })
                  }
                  items={languageItems}
                >
                  <SelectTrigger className="h-10 w-[170px] rounded-xl border-border/80 shadow-none">
                    <SelectValue placeholder="Ngôn ngữ" />
                  </SelectTrigger>
                  <SelectContent
                    alignItemWithTrigger={false}
                    className="max-w-xs min-w-(--anchor-width)"
                  >
                    <SelectGroup>
                      {languageItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  </SelectContent>
                </Select>
              </div>
            ) : null}
          </div>

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  data-tour="filters-mobile"
                  className="h-10 rounded-xl border-border/80 shadow-none md:hidden"
                />
              }
            >
              <Filter data-icon="inline-start" />
              Bộ lọc
              {activeFilterCount > 0 && (
                <Badge variant="secondary" className="ml-0.5 tabular-nums">
                  {activeFilterCount}
                </Badge>
              )}
            </DropdownMenuTrigger>
            <DropdownMenuContent
              className="max-h-[min(70dvh,28rem)] w-[min(calc(100vw-2rem),22rem)]"
              align="end"
            >
              <DropdownMenuGroup>
                <DropdownMenuLabel>Môn học</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={filters.course}
                  onValueChange={(value) => update({ course: value })}
                >
                  <DropdownMenuRadioItem value="all">
                    Tất cả
                  </DropdownMenuRadioItem>
                  {courses.map((name) => (
                    <DropdownMenuRadioItem
                      key={name}
                      value={name}
                      className="h-auto min-h-8 items-start py-1.5 whitespace-normal"
                    >
                      {name}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>Giảng viên</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={filters.lecturer}
                  onValueChange={(value) => update({ lecturer: value })}
                >
                  <DropdownMenuRadioItem value="all">
                    Tất cả
                  </DropdownMenuRadioItem>
                  {lecturerRoleGroups.map((group) => (
                    <React.Fragment key={group.role}>
                      <DropdownMenuLabel className="text-[11px] text-muted-foreground">
                        {group.role}
                      </DropdownMenuLabel>
                      {group.names.map((name) => (
                        <DropdownMenuRadioItem key={name} value={name}>
                          {formatLecturerWithStaffId(name, roster)}
                        </DropdownMenuRadioItem>
                      ))}
                    </React.Fragment>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                <DropdownMenuLabel>Phòng</DropdownMenuLabel>
                <DropdownMenuRadioGroup
                  value={filters.room}
                  onValueChange={(value) => update({ room: value })}
                >
                  <DropdownMenuRadioItem value="all">
                    Tất cả
                  </DropdownMenuRadioItem>
                  {roomBuildingGroups.map((group) => (
                    <React.Fragment key={group.building}>
                      <DropdownMenuLabel className="text-[11px] text-muted-foreground">
                        Tòa {group.building}
                      </DropdownMenuLabel>
                      {group.rooms.map((room) => (
                        <DropdownMenuRadioItem key={room} value={room}>
                          {room}
                        </DropdownMenuRadioItem>
                      ))}
                    </React.Fragment>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
              {showLanguageFilter ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuLabel>Ngôn ngữ</DropdownMenuLabel>
                    <DropdownMenuRadioGroup
                      value={filters.language}
                      onValueChange={(value) => update({ language: value })}
                    >
                      <DropdownMenuRadioItem value="all">
                        Tất cả
                      </DropdownMenuRadioItem>
                      {languages.map((l) => (
                        <DropdownMenuRadioItem key={l} value={l}>
                          {formatSectionLanguage(l)}
                        </DropdownMenuRadioItem>
                      ))}
                    </DropdownMenuRadioGroup>
                  </DropdownMenuGroup>
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>

          {activeFilterCount > 0 && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAll}
              className="text-muted-foreground"
            >
              Xóa lọc
            </Button>
          )}

          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size="sm"
                  className="h-10 rounded-xl border-border/80 shadow-none"
                />
              }
            >
              <EyeOff data-icon="inline-start" />
              Ẩn môn học
              {hiddenCourses.length > 0 ? (
                <Badge variant="secondary" className="ml-1 tabular-nums">
                  {hiddenCourses.length}
                </Badge>
              ) : null}
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              className="max-h-[min(70dvh,28rem)] w-[min(calc(100vw-2rem),24rem)] overflow-y-auto"
            >
              <DropdownMenuLabel>
                Chọn môn muốn ẩn khỏi thời khóa biểu
              </DropdownMenuLabel>
              {hiddenCourses.length > 0 ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuGroup>
                    <DropdownMenuCheckboxItem
                      checked={false}
                      onCheckedChange={onShowAllCourses}
                    >
                      Hiện tất cả môn
                    </DropdownMenuCheckboxItem>
                  </DropdownMenuGroup>
                </>
              ) : null}
              <DropdownMenuSeparator />
              <DropdownMenuGroup>
                {courses.map((name) => (
                  <DropdownMenuCheckboxItem
                    key={name}
                    checked={hiddenCourses.includes(name)}
                    onCheckedChange={() => onToggleCourseVisibility(name)}
                    className="h-auto min-h-8 items-start py-1.5 whitespace-normal"
                  >
                    {name}
                  </DropdownMenuCheckboxItem>
                ))}
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Nút cuộn trái/phải — cùng hàng toolbar, căn phải (desktop grid) */}
          {showScrollControls ? (
            <div
              data-tour="scroll"
              className={cn("ml-auto hidden items-center md:flex", controlGap)}
            >
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => onScrollByViewport?.(-1)}
                      disabled={!scrollState?.canScrollLeft}
                      aria-label="Cuộn sang trái"
                      className="size-10 rounded-xl border-border/80 shadow-none"
                    />
                  }
                >
                  <ChevronLeft />
                </TooltipTrigger>
                <TooltipContent>Cuộn sang trái</TooltipContent>
              </Tooltip>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      variant="outline"
                      size="icon"
                      onClick={() => onScrollByViewport?.(1)}
                      disabled={!scrollState?.canScrollRight}
                      aria-label="Cuộn sang phải"
                      className="size-10 rounded-xl border-border/80 shadow-none"
                    />
                  }
                >
                  <ChevronRight />
                </TooltipTrigger>
                <TooltipContent>Cuộn sang phải</TooltipContent>
              </Tooltip>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}
