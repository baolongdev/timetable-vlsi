"use client"

import Link from "next/link"
import {
  ArrowRightLeft,
  BookOpen,
  Building2,
  CalendarPlus,
  Download,
  FileImage,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Loader2,
  Table2,
} from "lucide-react"

import { HeaderUtilities } from "@/components/layout/header-utilities"
import { slugifyVi } from "@/lib/vi-text"
import {
  Menubar,
  MenubarContent,
  MenubarItem,
  MenubarMenu,
  MenubarSeparator,
  MenubarTrigger,
} from "@/components/ui/menubar"
import { cn } from "@/lib/utils"

type DeptItem = { id: string; name: string }

type PageMenubarProps = {
  /** Current page identifier — controls "Trang" menu active state */
  activePage: "timetable" | "courses" | "lecturers" | "councils"
  /** Department list */
  departments: DeptItem[]
  /** Current dept id (null if viewing all) */
  currentDeptId?: string
  /** Route prefix for dept links, defaults to activePage */
  deptRoute?: string
  /** Show "Chưa phân khoa" link in Bộ môn menu (lecturers only) */
  unassignedCount?: number
  /** Show "Chỉ thỉnh giảng" link in Bộ môn menu (lecturers only) */
  guestOnlyCount?: number
  /** Show export menu */
  exportMenu?: {
    onExport: () => void
    onExportImage?: () => void
    onExportPdf?: () => void
    /** File Excel phân công theo mẫu của Khoa (mọi khoa / tổ) */
    onExportExcel?: () => void
    /** Mở dialog gửi lời mời lịch dạy cho giảng viên */
    onSendCalendar?: () => void
    exporting?: boolean
  }
  /** Conflict badge slot (inserted between menubar and utilities) */
  conflictSlot?: React.ReactNode
  /** Extra action slot after utilities (e.g. "Thêm giảng viên" button) */
  actionSlot?: React.ReactNode
  className?: string
}

function DeptLink({
  d,
  active,
  route,
}: {
  d: DeptItem
  active: boolean
  route: string
}) {
  return (
    <MenubarItem
      className={cn("gap-2", active && "font-semibold")}
      render={<Link href={`/${route}/${slugifyVi(d.name, "khoa")}`} />}
    >
      {active ? "✓ " : null}
      {d.name}
    </MenubarItem>
  )
}

export function PageMenubar({
  activePage,
  departments,
  currentDeptId,
  deptRoute,
  unassignedCount,
  guestOnlyCount,
  exportMenu,
  conflictSlot,
  actionSlot,
  className,
}: PageMenubarProps) {
  const route = deptRoute ?? activePage

  return (
    <div
      data-tour="header-actions"
      className={cn("flex items-center gap-1", className)}
    >
      <Menubar className="h-9 rounded-xl border-0 bg-muted/40 p-0.5">
        {/* Bộ môn — only when departments exist */}
        {departments.length > 0 ? (
          <MenubarMenu>
            <MenubarTrigger className="gap-1.5 px-2.5">
              <Building2 className="size-4 shrink-0" />
              Bộ môn
            </MenubarTrigger>
            <MenubarContent align="start">
              {departments.map((d) => (
                <DeptLink
                  key={d.id}
                  d={d}
                  active={
                    d.id === currentDeptId ||
                    slugifyVi(d.name, "khoa") === currentDeptId
                  }
                  route={route}
                />
              ))}
              {unassignedCount ? (
                <MenubarItem
                  className="gap-2"
                  render={<Link href="/lecturers/unassigned" />}
                >
                  {currentDeptId === "unassigned" ? "✓ " : null}
                  Chưa phân khoa
                  <span className="ml-auto text-xs text-muted-foreground">
                    {unassignedCount}
                  </span>
                </MenubarItem>
              ) : null}
              {guestOnlyCount ? (
                <MenubarItem
                  className="gap-2"
                  render={<Link href="/lecturers/guest-only" />}
                >
                  {currentDeptId === "guest-only" ? "✓ " : null}
                  <ArrowRightLeft className="size-4" />
                  Chỉ thỉnh giảng
                  <span className="ml-auto text-xs text-muted-foreground">
                    {guestOnlyCount}
                  </span>
                </MenubarItem>
              ) : null}
              <MenubarSeparator />
              <MenubarItem
                className="gap-2"
                render={<Link href="/departments" />}
              >
                <Building2 className="size-4" />
                Quản lý khoa
              </MenubarItem>
            </MenubarContent>
          </MenubarMenu>
        ) : null}

        {/* Trang */}
        <MenubarMenu>
          <MenubarTrigger className="gap-1.5 px-2.5">
            <BookOpen className="size-4 shrink-0" />
            Trang
          </MenubarTrigger>
          <MenubarContent align="start">
            <MenubarItem className="gap-2" render={<Link href="/timetable" />}>
              {activePage === "timetable" ? "✓ " : null}
              Thời khóa biểu
            </MenubarItem>
            <MenubarItem className="gap-2" render={<Link href="/courses" />}>
              {activePage === "courses" ? "✓ " : null}
              Môn học
            </MenubarItem>
            <MenubarItem className="gap-2" render={<Link href="/lecturers" />}>
              {activePage === "lecturers" ? "✓ " : null}
              Giảng viên
            </MenubarItem>
            <MenubarSeparator />
            <MenubarItem className="gap-2" render={<Link href="/councils" />}>
              {activePage === "councils" ? "✓ " : null}
              <GraduationCap className="size-4" />
              Lịch hội đồng
            </MenubarItem>
          </MenubarContent>
        </MenubarMenu>

        {/* Xuất file — only for timetable */}
        {exportMenu ? (
          <MenubarMenu>
            <MenubarTrigger
              disabled={exportMenu.exporting}
              className="gap-1.5 px-2.5"
            >
              {exportMenu.exporting ? (
                <Loader2 className="size-4 shrink-0 animate-spin" />
              ) : (
                <Download className="size-4 shrink-0" />
              )}
              Xuất
            </MenubarTrigger>
            <MenubarContent align="end" className="w-64">
              <MenubarItem className="gap-2" onClick={exportMenu.onExport}>
                <Table2 className="size-4" />
                <div className="flex flex-col">
                  <span>File CSV</span>
                  <span className="text-[11px] text-muted-foreground">
                    Danh sách đang lọc — mở bằng Excel
                  </span>
                </div>
              </MenubarItem>
              {exportMenu.onExportExcel ? (
                <MenubarItem
                  className="gap-2"
                  disabled={exportMenu.exporting}
                  onClick={exportMenu.onExportExcel}
                >
                  <FileSpreadsheet className="size-4" />
                  <div className="flex flex-col">
                    <span>Excel phân công (.xlsx)</span>
                    <span className="text-[11px] text-muted-foreground">
                      Theo mẫu của Khoa — mọi tổ, kèm MSCB và CB giảng dạy
                    </span>
                  </div>
                </MenubarItem>
              ) : null}
              {exportMenu.onSendCalendar ? (
                <>
                  <MenubarSeparator />
                  <MenubarItem
                    className="gap-2"
                    onClick={exportMenu.onSendCalendar}
                  >
                    <CalendarPlus className="size-4" />
                    <div className="flex flex-col">
                      <span>Gửi lịch cho giảng viên</span>
                      <span className="text-[11px] text-muted-foreground">
                        Lời mời Google Calendar / Outlook qua email
                      </span>
                    </div>
                  </MenubarItem>
                </>
              ) : null}
              {exportMenu.onExportImage || exportMenu.onExportPdf ? (
                <MenubarSeparator />
              ) : null}
              {exportMenu.onExportImage ? (
                <MenubarItem
                  className="gap-2"
                  disabled={exportMenu.exporting}
                  onClick={exportMenu.onExportImage}
                >
                  <FileImage className="size-4" />
                  <div className="flex flex-col">
                    <span>Ảnh PNG</span>
                    <span className="text-[11px] text-muted-foreground">
                      Toàn bộ grid trong một ảnh nét cao
                    </span>
                  </div>
                </MenubarItem>
              ) : null}
              {exportMenu.onExportPdf ? (
                <MenubarItem
                  className="gap-2"
                  disabled={exportMenu.exporting}
                  onClick={exportMenu.onExportPdf}
                >
                  <FileText className="size-4" />
                  <div className="flex flex-col">
                    <span>File PDF</span>
                    <span className="text-[11px] text-muted-foreground">
                      Một trang, khổ giấy vừa đúng grid
                    </span>
                  </div>
                </MenubarItem>
              ) : null}
            </MenubarContent>
          </MenubarMenu>
        ) : null}
      </Menubar>

      {conflictSlot}
      <HeaderUtilities />
      {actionSlot}
    </div>
  )
}
