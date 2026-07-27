"use client"

import * as React from "react"
import {
  AlertTriangle,
  FileSpreadsheet,
  Loader2,
  Table2,
  TriangleAlert,
} from "lucide-react"

import { DeptPolicyDialog } from "@/components/dept-policy-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { appToast } from "@/lib/app-toast"
import { departmentStore } from "@/lib/department-store"
import {
  importableSheets,
  parseWorkbookSheet,
  readAssignmentWorkbook,
  type ParsedWorkbook,
  type WorkbookSheetInfo,
} from "@/lib/parse-assignment-xlsx"
import { IMPORT_ISSUE_LABEL } from "@/types/import-report"
import { cn } from "@/lib/utils"

type UploadAssignmentButtonProps = {
  /** Gọi sau khi import xong (id các khoa vừa thêm) */
  onImported?: (departmentIds: string[]) => void
  className?: string
}

/** Tóm tắt các dòng bị bỏ: "3 dòng bị bỏ — cột «Thứ» không thuộc 2–8" */
function skippedSummary(sheet: WorkbookSheetInfo): string {
  const kinds = [
    ...new Set(sheet.issues.map((i) => IMPORT_ISSUE_LABEL[i.code])),
  ]
  return `${sheet.skippedCount} dòng bị bỏ — ${kinds.join(", ")}`
}

/**
 * Một sheet trong danh sách chọn.
 *
 * Sheet không đủ cột bắt buộc vẫn được liệt kê nhưng vô hiệu hoá, kèm tên
 * cột thiếu — nếu ẩn đi, người dùng chỉ thấy "không có sheet hợp lệ" và
 * không có cách nào biết file đã đổi cấu trúc.
 */
function SheetRow({
  sheet,
  checked,
  onToggle,
}: {
  sheet: WorkbookSheetInfo
  checked: boolean
  onToggle: () => void
}) {
  const usable = sheet.rowCount > 0

  if (!usable) {
    return (
      <div className="flex flex-col gap-1 rounded-xl border border-dashed border-border/70 px-3.5 py-2.5 opacity-70">
        <span className="flex items-center gap-2.5 text-sm font-medium text-muted-foreground">
          <TriangleAlert className="size-4 shrink-0 text-amber-600 dark:text-amber-500" />
          {sheet.name}
          <span className="text-xs font-normal">— không đọc được</span>
        </span>
        {sheet.missingColumns?.length ? (
          <span className="pl-[26px] text-[11px] leading-relaxed text-muted-foreground">
            Thiếu cột:{" "}
            <span className="font-medium text-foreground/80">
              {sheet.missingColumns.join(", ")}
            </span>
            {sheet.foundColumns?.length ? (
              <>
                {" · "}Tìm thấy: {sheet.foundColumns.slice(0, 6).join(", ")}
                {sheet.foundColumns.length > 6 ? "…" : ""}
              </>
            ) : null}
          </span>
        ) : null}
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={onToggle}
      className={cn(
        "flex flex-col gap-1 rounded-xl border px-3.5 py-2.5 text-left",
        "transition-colors duration-150",
        checked
          ? "border-foreground/40 bg-muted/60"
          : "border-border/70 hover:border-foreground/20 hover:bg-muted/30"
      )}
    >
      <span className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2.5 text-sm font-medium">
          <Checkbox
            checked={checked}
            onCheckedChange={onToggle}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Chọn ${sheet.name}`}
          />
          <Table2 className="size-4 text-muted-foreground" />
          {sheet.name}
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {sheet.skippedCount > 0 ? (
            <Badge
              variant="outline"
              className="gap-1 border-amber-500/30 bg-amber-500/10 font-mono text-[11px] text-amber-700 tabular-nums dark:text-amber-400"
            >
              <AlertTriangle className="size-3" />
              {sheet.skippedCount}
            </Badge>
          ) : null}
          <Badge
            variant="secondary"
            className="font-mono text-[11px] tabular-nums"
          >
            {sheet.rowCount} nhóm
          </Badge>
        </span>
      </span>
      {sheet.skippedCount > 0 ? (
        <span className="pl-[26px] text-[11px] leading-relaxed text-muted-foreground">
          {skippedSummary(sheet)}
        </span>
      ) : null}
    </button>
  )
}

/**
 * Upload file Excel phân công (.xlsx). Mỗi sheet đọc được = một khoa/tổ —
 * dialog cho tick chọn những sheet cần đưa vào hệ thống, kèm số dòng bị bỏ
 * và lý do với sheet không đọc được.
 * Thêm khoa yêu cầu mật khẩu quản trị (`DEPT_POLICY_PASSWORD`).
 */
export function UploadAssignmentButton({
  onImported,
  className,
}: UploadAssignmentButtonProps) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const [pickerOpen, setPickerOpen] = React.useState(false)
  const [fileName, setFileName] = React.useState("")
  const [parsed, setParsed] = React.useState<ParsedWorkbook | null>(null)
  const [chosen, setChosen] = React.useState<Set<string>>(new Set())

  const [policyOpen, setPolicyOpen] = React.useState(false)

  const handleFile = async (file: File) => {
    setBusy(true)
    setError(null)
    try {
      const data = await file.arrayBuffer()
      const wb = readAssignmentWorkbook(data)
      const usable = importableSheets(wb)
      if (usable.length === 0) {
        // Nêu luôn cột nào thiếu thay vì chỉ nói "không hợp lệ"
        const reason = wb.sheets
          .filter((s) => s.missingColumns?.length)
          .slice(0, 2)
          .map((s) => `${s.name}: thiếu ${s.missingColumns!.join(", ")}`)
          .join(" · ")
        setError(
          reason
            ? `Không đọc được sheet nào — ${reason}`
            : "Không tìm thấy sheet phân công hợp lệ trong file."
        )
        return
      }
      setFileName(file.name)
      setParsed(wb)
      // Mặc định: 1 sheet dùng được thì chọn luôn; nhiều thì chưa chọn gì
      setChosen(usable.length === 1 ? new Set([usable[0].name]) : new Set())
      setPickerOpen(true)
    } catch {
      setError("Không đọc được file — cần đúng định dạng .xlsx.")
    } finally {
      setBusy(false)
    }
  }

  const toggleSheet = (name: string) => {
    setChosen((prev) => {
      const next = new Set(prev)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  const runImport = () => {
    if (!parsed || chosen.size === 0) return
    const ids: string[] = []
    const names: string[] = []
    for (const sheet of parsed.sheets) {
      if (!chosen.has(sheet.name)) continue
      const sections = parseWorkbookSheet(parsed, sheet.name)
      ids.push(
        departmentStore.addDepartment(sheet.name, fileName, sections, {
          silent: true,
        })
      )
      names.push(sheet.name)
    }
    setPickerOpen(false)
    setParsed(null)
    appToast.success(
      names.length === 1
        ? `Đã import khoa «${names[0]}»`
        : `Đã import ${names.length} khoa`,
      names.length > 1 ? names.join(", ") : undefined
    )
    onImported?.(ids)
  }

  /** Sau khi chọn sheet → yêu cầu mật khẩu rồi mới import */
  const requestImport = () => {
    if (!parsed || chosen.size === 0) return
    setPolicyOpen(true)
  }

  const usableCount = parsed ? importableSheets(parsed).length : 0

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void handleFile(file)
          e.target.value = ""
        }}
      />
      <Button
        variant="ghost"
        size="sm"
        className={className}
        disabled={busy}
        onClick={() => inputRef.current?.click()}
      >
        {busy ? (
          <Loader2 data-icon="inline-start" className="animate-spin" />
        ) : (
          <FileSpreadsheet data-icon="inline-start" />
        )}
        {busy ? "Đang đọc file…" : "Nhập phân công giảng dạy"}
      </Button>
      {error ? <span className="text-xs text-destructive">{error}</span> : null}

      {/* Sheet picker — mỗi sheet là một khoa/tổ */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
          <div className="flex flex-col gap-4 p-6">
            <DialogHeader className="gap-1.5">
              <DialogTitle className="text-lg font-semibold tracking-tight">
                Chọn khoa / tổ cần import
              </DialogTitle>
              <DialogDescription>
                <span className="font-medium text-foreground/80">
                  {fileName}
                </span>{" "}
                có {usableCount} sheet phân công đọc được
                {parsed && parsed.sheets.length > usableCount
                  ? ` (${parsed.sheets.length - usableCount} sheet bỏ qua)`
                  : ""}
                . Mỗi sheet được lưu thành một khoa riêng. Bước tiếp theo cần
                mật khẩu quản trị.
              </DialogDescription>
            </DialogHeader>

            <div className="scrollbar-minimal flex max-h-72 flex-col gap-1 overflow-y-auto">
              {parsed?.sheets.map((sheet) => (
                <SheetRow
                  key={sheet.name}
                  sheet={sheet}
                  checked={chosen.has(sheet.name)}
                  onToggle={() => toggleSheet(sheet.name)}
                />
              ))}
            </div>
          </div>

          <DialogFooter className="mx-0 mb-0 border-t border-border/60 bg-muted/30 px-6 py-4">
            <Button
              type="button"
              variant="outline"
              className="rounded-xl"
              onClick={() => setPickerOpen(false)}
            >
              Hủy
            </Button>
            <Button
              type="button"
              className="rounded-xl"
              disabled={chosen.size === 0}
              onClick={requestImport}
            >
              Import {chosen.size > 0 ? `${chosen.size} khoa` : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <DeptPolicyDialog
        open={policyOpen}
        onOpenChange={setPolicyOpen}
        title="Xác nhận thêm khoa"
        description={`Nhập mật khẩu quản trị để import ${chosen.size} khoa/tổ vào hệ thống.`}
        confirmLabel="Import"
        onVerified={runImport}
      />
    </>
  )
}
