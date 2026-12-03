"use client"

import * as React from "react"
import { Pencil } from "lucide-react"
import { useRouter } from "next/navigation"

import { DeptPolicyDialog } from "@/components/dept-policy-dialog"
import { Button } from "@/components/ui/button"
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
import { departmentStore, type Department } from "@/lib/department-store"
import { lecturerStore } from "@/lib/lecturer-store"
import { slugifyVi } from "@/lib/vi-text"

export function DepartmentRenameButton({
  department,
}: {
  department: Pick<Department, "id" | "name">
}) {
  const router = useRouter()
  const [editOpen, setEditOpen] = React.useState(false)
  const [policyOpen, setPolicyOpen] = React.useState(false)
  const [name, setName] = React.useState(department.name)
  const [pendingName, setPendingName] = React.useState("")
  const [error, setError] = React.useState<string | null>(null)

  const openEditor = () => {
    setName(department.name)
    setError(null)
    setEditOpen(true)
  }

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const trimmed = name.trim()
    if (!trimmed) {
      setError("Vui lòng nhập tên sheet.")
      return
    }
    const nextId = slugifyVi(trimmed, "khoa")
    const duplicate = departmentStore
      .getSnapshot()
      .items.find(
        (item) =>
          item.id !== department.id &&
          (item.id === nextId || item.routeAliases?.includes(nextId))
      )
    if (duplicate) {
      setError(`Tên này đã được dùng bởi sheet «${duplicate.name}».`)
      return
    }
    if (trimmed === department.name && nextId === department.id) {
      setEditOpen(false)
      return
    }
    setPendingName(trimmed)
    setEditOpen(false)
    setPolicyOpen(true)
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label={`Đổi tên ${department.name}`}
        title={
          slugifyVi(department.name, "khoa") === department.id
            ? "Đổi tên sheet"
            : "Cập nhật tên và URL sheet"
        }
        onClick={openEditor}
      >
        <Pencil />
      </Button>

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-md">
          <form onSubmit={submit}>
            <div className="flex flex-col gap-5 p-6">
              <DialogHeader className="gap-1.5">
                <DialogTitle className="text-lg font-semibold tracking-tight">
                  Đổi tên sheet
                </DialogTitle>
                <DialogDescription>
                  Đường dẫn sẽ tự đổi theo slug tên mới. Ví dụ: BK 262 thành
                  bk-262.
                </DialogDescription>
              </DialogHeader>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`department-rename-${department.id}`}>
                  Tên sheet
                </Label>
                <Input
                  id={`department-rename-${department.id}`}
                  value={name}
                  onChange={(event) => {
                    setName(event.target.value)
                    if (error) setError(null)
                  }}
                  autoFocus
                  className="h-10 rounded-xl"
                  aria-invalid={error ? true : undefined}
                />
                {error ? (
                  <p className="text-sm text-destructive" role="alert">
                    {error}
                  </p>
                ) : null}
              </div>
            </div>

            <DialogFooter className="mx-0 mb-0 border-t border-border/60 bg-muted/30 px-6 py-4">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setEditOpen(false)}
              >
                Hủy
              </Button>
              <Button type="submit" className="rounded-xl">
                Tiếp tục
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <DeptPolicyDialog
        open={policyOpen}
        onOpenChange={setPolicyOpen}
        title="Xác nhận đổi tên sheet"
        description={`Đổi «${department.name}» thành «${pendingName}» và cập nhật đường dẫn theo tên mới? Dữ liệu dùng chung và liên kết giảng viên sẽ được giữ.`}
        confirmLabel="Xác nhận đổi tên"
        onVerified={() => {
          const oldId = department.id
          const nextId = departmentStore.renameDepartment(oldId, pendingName)
          if (nextId) {
            lecturerStore.renameDepartmentId(oldId, nextId)
            router.replace(`/timetable/${nextId}`)
          }
          setPendingName("")
        }}
      />
    </>
  )
}
