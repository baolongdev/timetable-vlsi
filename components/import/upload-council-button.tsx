"use client"

import * as React from "react"
import { FileSpreadsheet, Loader2, TriangleAlert } from "lucide-react"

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
import { councilStore } from "@/lib/council-store"
import {
  importableCouncilSheets,
  mergeCouncils,
  readCouncilWorkbook,
  type CouncilSheetInfo,
  type ParsedCouncilWorkbook,
} from "@/lib/parse-council-xlsx"
import { IMPORT_ISSUE_LABEL } from "@/types/import-report"
import { cn } from "@/lib/utils"

type Props = {
  onImported?: (batchId: string) => void
  className?: string
}

/**
 * Sheet nào KHÔNG nên chọn sẵn.
 *
 * File thật có sheet «Loại khỏi HĐ» — cấu trúc cột giống hệt sheet lịch nên
 * parser đọc được, nhưng nội dung là các đề tài đã BỊ LOẠI. Chọn sẵn nó sẽ
 * thêm hội đồng ma vào lịch. Vẫn liệt kê để người dùng tự quyết, chỉ là
 * không tick sẵn.
 */
const EXCLUDE_BY_DEFAULT = /loại|loai|removed|huỷ|huy|cancel/i

function isRecommended(sheet: CouncilSheetInfo): boolean {
  return sheet.councilCount > 0 && !EXCLUDE_BY_DEFAULT.test(sheet.name)
}

function skippedSummary(sheet: CouncilSheetInfo): string {
  const kinds = [
    ...new Set(sheet.issues.map((i) => IMPORT_ISSUE_LABEL[i.code])),
  ]
  return `${sheet.skippedCount} dòng bị bỏ — ${kinds.join(", ")}`
}

function SheetRow({
  sheet,
  checked,
  onToggle,
}: {
  sheet: CouncilSheetInfo
  checked: boolean
  onToggle: () => void
}) {
  if (sheet.councilCount === 0) {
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
          </span>
        ) : null}
      </div>
    )
  }

  const suspicious = !isRecommended(sheet)

  return (
    <label
      className={cn(
        "flex cursor-pointer flex-col gap-1 rounded-xl border px-3.5 py-2.5 transition-colors",
        checked
          ? "border-primary/40 bg-accent/40"
          : "border-border/70 hover:bg-accent/30"
      )}
    >
      <span className="flex items-center gap-2.5">
        <Checkbox checked={checked} onCheckedChange={onToggle} />
        <span className="min-w-0 flex-1 truncate text-sm font-medium">
          {sheet.name}
        </span>
        <Badge
          variant="secondary"
          className="shrink-0 font-mono text-[11px] tabular-nums"
        >
          {sheet.councilCount} HĐ · {sheet.topicCount} đề tài
        </Badge>
      </span>
      {suspicious ? (
        <span className="pl-[26px] text-[11px] leading-relaxed text-amber-700 dark:text-amber-500">
          Sheet này trông như danh sách đã loại — chỉ tick nếu bạn chắc chắn.
        </span>
      ) : null}
      {sheet.skippedCount > 0 ? (
        <span className="pl-[26px] text-[11px] leading-relaxed text-muted-foreground">
          {skippedSummary(sheet)}
        </span>
      ) : null}
    </label>
  )
}

/** Nút nhập file lịch hội đồng bảo vệ (.xlsx) */
export function UploadCouncilButton({ onImported, className }: Props) {
  const inputRef = React.useRef<HTMLInputElement>(null)
  const [busy, setBusy] = React.useState(false)
  const [parsed, setParsed] = React.useState<ParsedCouncilWorkbook | null>(null)
  const [fileName, setFileName] = React.useState("")
  const [picked, setPicked] = React.useState<Set<string>>(new Set())

  const pickFile = () => inputRef.current?.click()

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // Cho phép chọn lại đúng file vừa chọn
    e.target.value = ""
    if (!file) return

    setBusy(true)
    try {
      const wb = readCouncilWorkbook(await file.arrayBuffer())
      const usable = importableCouncilSheets(wb)
      if (usable.length === 0) {
        const missing = wb.sheets
          .flatMap((s) => s.missingColumns ?? [])
          .filter((v, i, a) => a.indexOf(v) === i)
        appToast.error(
          "Không đọc được file",
          missing.length
            ? `Không sheet nào đủ cột bắt buộc. Thiếu: ${missing.join(", ")}`
            : "Không sheet nào có cấu trúc lịch hội đồng."
        )
        return
      }
      setParsed(wb)
      setFileName(file.name)
      setPicked(new Set(usable.filter(isRecommended).map((s) => s.name)))
    } catch (err) {
      console.error("[upload-council]", err)
      appToast.error(
        "Không đọc được file",
        "File có thể hỏng hoặc sai định dạng."
      )
    } finally {
      setBusy(false)
    }
  }

  const confirm = () => {
    if (!parsed) return
    const groups = [...picked]
      .map((n) => parsed.bySheet.get(n))
      .filter((v): v is NonNullable<typeof v> => Boolean(v))
    if (groups.length === 0) return

    const councils = mergeCouncils(groups)
    const id = councilStore.addBatch(fileName, councils)
    setParsed(null)
    setPicked(new Set())
    onImported?.(id)
  }

  const totals = React.useMemo(() => {
    if (!parsed) return { councils: 0, topics: 0 }
    let councils = 0
    let topics = 0
    for (const n of picked) {
      const s = parsed.sheets.find((x) => x.name === n)
      if (!s) continue
      councils += s.councilCount
      topics += s.topicCount
    }
    return { councils, topics }
  }, [parsed, picked])

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept=".xlsx,.xls"
        className="hidden"
        onChange={onFile}
      />
      <Button
        type="button"
        variant="outline"
        onClick={pickFile}
        disabled={busy}
        className={cn("gap-2", className)}
      >
        {busy ? (
          <Loader2 className="size-4 animate-spin" />
        ) : (
          <FileSpreadsheet className="size-4" />
        )}
        {/* Cùng khuôn với nút nhập phân công: động từ «Nhập» + nói rõ nhập gì */}
        {busy ? "Đang đọc file…" : "Nhập lịch hội đồng"}
      </Button>

      <Dialog
        open={Boolean(parsed)}
        onOpenChange={(open) => {
          if (!open) setParsed(null)
        }}
      >
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-lg">
          <div className="flex max-h-[70dvh] flex-col gap-4 overflow-y-auto p-6">
            <DialogHeader className="gap-1.5">
              <DialogTitle className="text-lg font-semibold tracking-tight">
                Chọn sheet để nhập
              </DialogTitle>
              <DialogDescription>
                <span className="font-medium text-foreground/80">
                  {fileName}
                </span>{" "}
                — chọn các sheet chứa lịch bảo vệ. Nhập lại cùng tên file sẽ ghi
                đè đợt cũ.
              </DialogDescription>
            </DialogHeader>

            <div className="flex flex-col gap-2">
              {parsed?.sheets.map((s) => (
                <SheetRow
                  key={s.name}
                  sheet={s}
                  checked={picked.has(s.name)}
                  onToggle={() =>
                    setPicked((prev) => {
                      const next = new Set(prev)
                      if (next.has(s.name)) next.delete(s.name)
                      else next.add(s.name)
                      return next
                    })
                  }
                />
              ))}
            </div>
          </div>

          <DialogFooter className="mx-0 mb-0 items-center border-t border-border/60 bg-muted/30 px-6 py-4 sm:justify-between">
            <span className="text-xs text-muted-foreground">
              {totals.councils} hội đồng · {totals.topics} đề tài
            </span>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setParsed(null)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                className="rounded-xl"
                disabled={picked.size === 0}
                onClick={confirm}
              >
                Nhập {picked.size > 0 ? `${picked.size} sheet` : ""}
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
