"use client"

import * as React from "react"

import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

export type DeptPolicyDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title?: string
  description?: string
  confirmLabel?: string
  destructive?: boolean
  onConfirmed: () => void
}

/** Hộp xác nhận đơn giản cho thao tác cần người dùng xác nhận rõ ràng. */
export function DeptPolicyDialog({
  open,
  onOpenChange,
  title = "Xác nhận thao tác",
  description = "Bạn có chắc muốn tiếp tục?",
  confirmLabel = "Xác nhận",
  destructive = false,
  onConfirmed,
}: DeptPolicyDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-sm">
        {open ? (
          <div>
            <div className="flex flex-col gap-4 p-6">
              <DialogHeader className="gap-1.5">
                <DialogTitle className="text-lg font-semibold tracking-tight">
                  {title}
                </DialogTitle>
                <DialogDescription>{description}</DialogDescription>
              </DialogHeader>
            </div>
            <DialogFooter className="mx-0 mb-0 border-t border-border/60 bg-muted/30 px-6 py-4">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => onOpenChange(false)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                className="rounded-xl"
                variant={destructive ? "destructive" : "default"}
                onClick={() => {
                  onConfirmed()
                  onOpenChange(false)
                }}
              >
                {confirmLabel}
              </Button>
            </DialogFooter>
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  )
}
