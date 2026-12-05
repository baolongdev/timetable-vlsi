"use client"

import * as React from "react"
import { Pencil } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { councilStore } from "@/lib/council-store"
import type { Council } from "@/types/council"

const CAMPUS_OPTIONS = [
  { value: "Cơ sở 1", label: "Cơ sở 1 — 268 Lý Thường Kiệt, Q.10" },
  { value: "Cơ sở 2", label: "Cơ sở 2 — Tân Lập, Đông Hòa, Dĩ An" },
]

export function CouncilEditDialog({
  council,
  triggerClassName,
}: {
  council: Council
  triggerClassName?: string
}) {
  const [open, setOpen] = React.useState(false)
  const [campus, setCampus] = React.useState(council.campus)
  const [room, setRoom] = React.useState(council.room)
  const [date, setDate] = React.useState(council.date)
  const [startTime, setStartTime] = React.useState(council.startTime)

  // Nạp lại giá trị mới nhất mỗi lần mở dialog. Làm trong handler thay vì
  // useEffect: tránh render thừa, và không ghi đè chỗ đang sửa dở khi vòng
  // đồng bộ kéo về bản `council` mới trong lúc dialog còn mở.
  const handleOpenChange = (next: boolean) => {
    if (next) {
      setCampus(council.campus)
      setRoom(council.room)
      setDate(council.date)
      setStartTime(council.startTime)
    }
    setOpen(next)
  }

  const hasChanges =
    campus !== council.campus ||
    room !== council.room ||
    date !== council.date ||
    startTime !== council.startTime

  const handleSave = () => {
    councilStore.updateCouncil(council.id, {
      campus: campus.trim(),
      room: room.trim(),
      date,
      startTime,
    })
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className={triggerClassName}
            aria-label="Chỉnh sửa hội đồng"
          />
        }
      >
        <Pencil className="size-3.5" />
      </DialogTrigger>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-sm">
        <div className="flex flex-col gap-4 p-6">
          <DialogHeader className="gap-1.5">
            <DialogTitle>Chỉnh sửa hội đồng</DialogTitle>
            <DialogDescription className="truncate">
              {council.name}
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>Cơ sở bảo vệ</Label>
              <Select value={campus} onValueChange={(v) => setCampus(v ?? "")}>
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Chọn cơ sở" />
                </SelectTrigger>
                <SelectContent>
                  {CAMPUS_OPTIONS.map((opt) => (
                    <SelectItem key={opt.value} value={opt.value}>
                      {opt.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex flex-col gap-1.5">
              <Label htmlFor="council-room">Phòng</Label>
              <Input
                id="council-room"
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="vd. A3.204"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="council-date">Ngày</Label>
                <Input
                  id="council-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="council-time">Giờ bắt đầu</Label>
                <Input
                  id="council-time"
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                />
              </div>
            </div>
          </div>
        </div>

        <DialogFooter className="border-t border-border/60 bg-muted/30 px-6 py-4">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Hủy
          </Button>
          <Button onClick={handleSave} disabled={!hasChanges}>
            Lưu
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
