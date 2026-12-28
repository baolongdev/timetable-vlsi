"use client"

import * as React from "react"
import Link from "next/link"
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  Download,
  Loader2,
  Mail,
  XCircle,
} from "lucide-react"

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
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { SEMESTER_START_DATE } from "@/data/timetable-constants"
import { appToast } from "@/lib/app-toast"
import { buildIcs, isMonday, sectionsToEvents } from "@/lib/calendar-ics"
import {
  isPlausibleEmail,
  teachersInDepartment,
  type DepartmentTeacher,
} from "@/lib/lecturer-calendar"
import { cn } from "@/lib/utils"
import { slugifyVi } from "@/lib/vi-text"
import type { Department } from "@/types/department"
import type { Lecturer } from "@/types/lecturer"

const START_STORAGE_KEY = "calendar-semester-start"

function readSavedStart(): string {
  if (typeof window === "undefined") return SEMESTER_START_DATE
  try {
    return window.localStorage.getItem(START_STORAGE_KEY) || SEMESTER_START_DATE
  } catch {
    return SEMESTER_START_DATE
  }
}

type MailStatus = { configured: boolean; from: string | null }

type RowResult =
  | { state: "sending" }
  | { state: "sent"; sent: number; failed: number }
  | { state: "error"; message: string }

const ERROR_TEXT: Record<string, string> = {
  mail_not_configured: "Server chưa cấu hình gửi mail",
  send_password_not_configured: "Server chưa đặt mật khẩu gửi",
  lecturer_has_no_email: "Giảng viên chưa có email",
  semester_start_not_monday: "Ngày bắt đầu phải là thứ Hai",
  rate_limited: "Gửi quá nhiều — đợi vài phút",
  not_found: "Không tìm thấy khoa / giảng viên trên server",
  already_sent_recently: "Vừa gửi cho người này — đợi 10 phút",
  send_failed: "Gửi mail thất bại",
  mongo_not_configured: "Server chưa kết nối cơ sở dữ liệu",
}

function downloadFile(name: string, content: string) {
  const blob = new Blob([content], { type: "text/calendar;charset=utf-8" })
  const url = URL.createObjectURL(blob)
  const a = document.createElement("a")
  a.href = url
  a.download = name
  a.click()
  URL.revokeObjectURL(url)
}

export function CalendarInviteDialog({
  open,
  onOpenChange,
  dept,
  roster,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  dept: Department | null
  roster: Lecturer[]
}) {
  const [semesterStart, setSemesterStart] = React.useState(readSavedStart)
  const [mailStatus, setMailStatus] = React.useState<MailStatus | null>(null)
  /** Lưu người BỊ BỎ chọn → mặc định chọn mọi người có email, không cần effect */
  const [excluded, setExcluded] = React.useState<Set<string>>(new Set())
  const [results, setResults] = React.useState<Record<string, RowResult>>({})
  const [sending, setSending] = React.useState(false)
  /** Mật khẩu gửi — chỉ giữ trong bộ nhớ, không lưu trình duyệt */
  const [password, setPassword] = React.useState("")

  React.useEffect(() => {
    if (!open) return
    let cancelled = false
    fetch("/api/calendar/invite")
      .then((res) => (res.ok ? (res.json() as Promise<MailStatus>) : null))
      .then((status) => {
        if (!cancelled) setMailStatus(status)
      })
      .catch(() => {
        if (!cancelled) setMailStatus(null)
      })
    return () => {
      cancelled = true
    }
  }, [open])

  const teachers = React.useMemo(
    () => (dept ? teachersInDepartment(dept, roster) : []),
    [dept, roster]
  )
  const startValid = isMonday(semesterStart)

  const canEmail = (t: DepartmentTeacher) =>
    Boolean(t.lecturer && isPlausibleEmail(t.lecturer.email))
  const selected = teachers.filter(
    (t) => canEmail(t) && !excluded.has(t.lecturer!.id)
  )
  /** Bỏ người đã gửi thành công trong lần mở dialog này — tránh gửi trùng */
  const pending = selected.filter(
    (t) => results[t.lecturer!.id]?.state !== "sent"
  )
  const eventCount = (t: DepartmentTeacher) =>
    startValid
      ? sectionsToEvents(
          t.sections,
          semesterStart,
          t.lecturer?.staffId || t.lecturer?.id || t.name
        ).events.length
      : t.sections.length
  const missingEmail = teachers.filter((t) => !canEmail(t)).length

  const updateStart = (value: string) => {
    setSemesterStart(value)
    try {
      window.localStorage.setItem(START_STORAGE_KEY, value)
    } catch {
      // Bộ nhớ trình duyệt bị chặn — chỉ giữ trong phiên
    }
  }

  const toggle = (id: string, checked: boolean) => {
    setExcluded((prev) => {
      const next = new Set(prev)
      if (checked) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const downloadIcs = (t: DepartmentTeacher) => {
    const { events } = sectionsToEvents(
      t.sections,
      semesterStart,
      t.lecturer?.staffId || t.lecturer?.id || t.name
    )
    if (events.length === 0) {
      appToast.warning("Không có buổi nào đặt lịch được", t.name)
      return
    }
    downloadFile(
      `lich-day-${slugifyVi(t.name, "giang-vien")}.ics`,
      buildIcs(events, { method: "PUBLISH" })
    )
  }

  const sendAll = async () => {
    if (!dept || sending || pending.length === 0 || !password.trim()) return
    setSending(true)
    let okCount = 0
    for (const t of pending) {
      const id = t.lecturer!.id
      setResults((prev) => ({ ...prev, [id]: { state: "sending" } }))
      try {
        const res = await fetch("/api/calendar/invite", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            deptId: dept.id,
            lecturerId: id,
            password,
            semesterStart,
          }),
        })
        const data = (await res.json().catch(() => ({}))) as {
          error?: string
          sent?: number
          failed?: string[]
        }
        if (
          data.error === "wrong_password" ||
          data.error === "too_many_wrong_passwords"
        ) {
          setResults((prev) => {
            const next = { ...prev }
            delete next[id]
            return next
          })
          appToast.error(
            data.error === "wrong_password"
              ? "Sai mật khẩu gửi"
              : "Nhập sai quá nhiều lần — đợi 10 phút"
          )
          break
        }
        if (!res.ok || data.error) {
          const message =
            ERROR_TEXT[data.error ?? ""] ?? `Lỗi ${data.error ?? res.status}`
          setResults((prev) => ({ ...prev, [id]: { state: "error", message } }))
          // Lỗi cấu hình chung — gửi tiếp cho người khác cũng sẽ hỏng
          if (
            data.error === "mail_not_configured" ||
            data.error === "rate_limited"
          ) {
            break
          }
          continue
        }
        okCount++
        setResults((prev) => ({
          ...prev,
          [id]: {
            state: "sent",
            sent: data.sent ?? 0,
            failed: data.failed?.length ?? 0,
          },
        }))
      } catch {
        setResults((prev) => ({
          ...prev,
          [id]: { state: "error", message: "Lỗi mạng" },
        }))
      }
    }
    setSending(false)
    if (okCount > 0) {
      appToast.success(
        "Đã gửi lời mời lịch",
        `${okCount}/${pending.length} giảng viên · mỗi người 1 email`
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={(next) => !sending && onOpenChange(next)}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <div className="flex max-h-[85dvh] min-w-0 flex-col gap-4 p-4 sm:p-6">
          <DialogHeader className="shrink-0 gap-1.5">
            <DialogTitle className="flex items-center gap-2">
              <CalendarPlus className="size-5" />
              Gửi lịch dạy cho giảng viên
            </DialogTitle>
            <DialogDescription>
              Gửi thời khóa biểu học kỳ cho từng giảng viên qua email. Lịch lặp
              hằng tuần và bỏ đúng các tuần nghỉ; gửi lại sẽ cập nhật lịch cũ,
              không tạo bản trùng.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-wrap items-end gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="semester-start">Thứ Hai của tuần 1</Label>
              <Input
                id="semester-start"
                type="date"
                value={semesterStart}
                onChange={(e) => updateStart(e.target.value)}
                className="w-[170px]"
                aria-invalid={semesterStart !== "" && !startValid}
              />
            </div>
            <p
              className={cn(
                "pb-2 text-xs",
                startValid ? "text-muted-foreground" : "text-destructive"
              )}
            >
              {startValid
                ? "Tuần 1 trong file Excel bắt đầu từ ngày này."
                : "Chọn đúng ngày thứ Hai bắt đầu tuần 1 của học kỳ."}
            </p>
          </div>

          {mailStatus && !mailStatus.configured ? (
            <div className="flex gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs">
              <AlertTriangle className="size-4 shrink-0 text-amber-600" />
              <span>
                Server chưa cấu hình gửi mail nên chưa gửi lời mời được. Vẫn có
                thể <strong>tải file .ics</strong> cho từng người để nhập lịch
                thủ công.
              </span>
            </div>
          ) : null}
          {missingEmail > 0 ? (
            <p className="text-xs text-muted-foreground">
              {missingEmail} người chưa có email —{" "}
              <Link href="/lecturers" className="underline underline-offset-2">
                thêm ở trang Giảng viên
              </Link>
              .
            </p>
          ) : null}

          <div className="scrollbar-minimal min-h-0 flex-1 overflow-auto rounded-xl border border-border/70">
            {teachers.length === 0 ? (
              <p className="p-6 text-center text-sm text-muted-foreground">
                Chưa có nhóm lớp nào được phân công trong sheet này.
              </p>
            ) : (
              <ul className="divide-y divide-border/70">
                {teachers.map((t) => {
                  const id = t.lecturer?.id
                  const emailOk = canEmail(t)
                  const result = id ? results[id] : undefined
                  return (
                    <li
                      key={t.name}
                      className="flex items-center gap-3 px-3 py-2.5"
                    >
                      <Checkbox
                        checked={emailOk && !excluded.has(id!)}
                        disabled={!emailOk || sending}
                        onCheckedChange={(checked) => toggle(id!, checked)}
                        aria-label={`Chọn ${t.name}`}
                      />
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate text-sm font-medium">
                          {t.name}
                        </span>
                        <span
                          className={cn(
                            "truncate text-xs",
                            emailOk ? "text-muted-foreground" : "text-amber-600"
                          )}
                        >
                          {!t.lecturer
                            ? "Không có trong danh sách giảng viên"
                            : emailOk
                              ? t.lecturer.email
                              : "Chưa có email"}
                        </span>
                      </div>
                      <Badge
                        variant="outline"
                        className="shrink-0 tabular-nums"
                      >
                        {eventCount(t)} buổi
                      </Badge>
                      <RowStatus result={result} />
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-sm"
                        disabled={!startValid}
                        onClick={() => downloadIcs(t)}
                        title="Tải file .ics để nhập lịch thủ công"
                        aria-label={`Tải lịch .ics của ${t.name}`}
                      >
                        <Download className="size-4" />
                      </Button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="send-password">Mật khẩu gửi</Label>
            <Input
              id="send-password"
              type="password"
              autoComplete="off"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void sendAll()
              }}
              disabled={sending}
              placeholder="Nhập mật khẩu để gửi email"
              className="max-w-[260px]"
            />
          </div>

          <DialogFooter className="shrink-0 flex-row items-center justify-between gap-2 sm:justify-between">
            <span className="text-xs text-muted-foreground">
              {mailStatus?.from ? `Gửi từ ${mailStatus.from} · ` : ""}
              {pending.length} người · {pending.length} email (mỗi người 1
              email)
            </span>
            <Button
              type="button"
              onClick={() => void sendAll()}
              disabled={
                !startValid ||
                sending ||
                pending.length === 0 ||
                !password.trim() ||
                mailStatus?.configured === false
              }
              className="gap-1.5"
            >
              {sending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Mail className="size-4" />
              )}
              Gửi lời mời
            </Button>
          </DialogFooter>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function RowStatus({ result }: { result?: RowResult }) {
  if (!result) return null
  if (result.state === "sending") {
    return <Loader2 className="size-4 shrink-0 animate-spin" />
  }
  if (result.state === "error") {
    return (
      <span
        className="flex shrink-0 items-center gap-1 text-xs text-destructive"
        title={result.message}
      >
        <XCircle className="size-4" />
        <span className="hidden sm:inline">{result.message}</span>
      </span>
    )
  }
  return (
    <span
      className={cn(
        "flex shrink-0 items-center gap-1 text-xs",
        result.failed ? "text-amber-600" : "text-emerald-600"
      )}
    >
      <CheckCircle2 className="size-4" />
      {result.failed
        ? `${result.sent} gửi, ${result.failed} lỗi`
        : `Đã gửi ${result.sent} email`}
    </span>
  )
}
