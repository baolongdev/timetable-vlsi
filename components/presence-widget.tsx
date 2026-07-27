"use client"

import * as React from "react"
import { usePathname } from "next/navigation"
import { Pencil, Users } from "lucide-react"

import {
  Avatar,
  AvatarFallback,
  AvatarGroup,
  AvatarGroupCount,
} from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { getInitials, getPersonColor } from "@/lib/person-color"
import {
  effectiveDisplayName,
  presenceIdentity,
  PRESENCE_PROFILE_KEY,
  type PresenceProfile,
} from "@/lib/presence-profile"
import { cn } from "@/lib/utils"
import type { PresenceUser } from "@/types/presence"

export { PRESENCE_PROFILE_KEY }

/**
 * Nhịp heartbeat. 30s thay vì 12s: mỗi nhịp là một lần ghi Mongo cho MỖI
 * thiết bị đang mở tab, mà danh sách «đang xem» không cần chính xác tới giây.
 */
const HEARTBEAT_MS = 30_000
const MAX_AVATARS = 5
/** Nhãn team luôn hiện trước; tên cá nhân xem khi hover */
export const PRESENCE_TEAM_LABEL = "ACLAB TEAM"

function personalLabel(u: { displayName: string; anonymous: boolean }): string {
  return u.anonymous || !u.displayName.trim() ? "Ẩn danh" : u.displayName.trim()
}

type PresenceContextValue = {
  users: PresenceUser[]
  count: number
  configured: boolean | null
  selfDeviceId: string | null
  profile: PresenceProfile
  openNameDialog: () => void
  /** Người dùng đã tự đặt tên / chọn ẩn danh chưa */
  named: boolean
  hydrated: boolean
}

const PresenceContext = React.createContext<PresenceContextValue | null>(null)

async function heartbeat(body: {
  deviceId: string
  displayName: string
  anonymous: boolean
  path: string
}): Promise<{
  users: PresenceUser[]
  count: number
  configured: boolean
  selfDeviceId: string | null
} | null> {
  try {
    const res = await fetch("/api/presence", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
    })
    if (res.status === 503) {
      return { users: [], count: 0, configured: false, selfDeviceId: null }
    }
    if (!res.ok) return null
    const data = (await res.json()) as {
      users?: PresenceUser[]
      count?: number
      selfDeviceId?: string
    }
    return {
      users: data.users ?? [],
      count: data.count ?? 0,
      configured: true,
      selfDeviceId: data.selfDeviceId ?? body.deviceId,
    }
  } catch {
    return null
  }
}

/**
 * Provider: mỗi thiết bị 1 slot online; networkTag = hash IP (server).
 * Nhiều máy cùng WiFi vẫn hiện đủ nhiều người.
 */
export function PresenceProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  // Danh tính đọc thẳng từ external store — không cần effect khởi tạo
  const identity = React.useSyncExternalStore(
    presenceIdentity.subscribe,
    presenceIdentity.getSnapshot,
    presenceIdentity.getServerSnapshot
  )
  const { profile, deviceId, hydrated } = identity

  const [users, setUsers] = React.useState<PresenceUser[]>([])
  const [configured, setConfigured] = React.useState<boolean | null>(null)
  const [selfDeviceId, setSelfDeviceId] = React.useState<string | null>(null)
  const [nameOpen, setNameOpen] = React.useState(false)
  const [nameDraft, setNameDraft] = React.useState("")

  const openNameDialog = React.useCallback(() => {
    setNameDraft(presenceIdentity.getSnapshot().profile.displayName)
    setNameOpen(true)
  }, [])

  /**
   * `tick` phải có identity ổn định, nếu không thì mỗi lần đổi trang là
   * effect heartbeat teardown + dựng lại timer. Giá trị mới nhất được đưa
   * vào ref trong effect (không gán lúc render).
   */
  const latestRef = React.useRef({ profile, pathname, deviceId })
  React.useEffect(() => {
    latestRef.current = { profile, pathname, deviceId }
  }, [profile, pathname, deviceId])

  const tick = React.useCallback(async () => {
    const { profile: p, pathname: path, deviceId: id } = latestRef.current
    if (!id) return
    const displayName = effectiveDisplayName(p)
    const result = await heartbeat({
      deviceId: id,
      displayName,
      anonymous: p.anonymous,
      path: path || "/",
    })
    if (!result) return
    setConfigured(result.configured)
    setSelfDeviceId(result.selfDeviceId)
    if (result.configured) {
      setUsers(result.users)
    } else {
      // Không có Mongo → chỉ hiện chính mình, đánh dấu «chỉ máy này»
      setUsers([
        {
          deviceId: id,
          networkKey: "local",
          networkTag: "LOC",
          displayName,
          anonymous: p.anonymous,
          lastSeen: Date.now(),
          isSelf: true,
        },
      ])
    }
  }, [])

  React.useEffect(() => {
    if (!deviceId) return

    let timer = 0
    const start = () => {
      if (timer) window.clearInterval(timer)
      timer = window.setInterval(() => void tick(), HEARTBEAT_MS)
    }
    const stop = () => {
      if (timer) window.clearInterval(timer)
      timer = 0
    }

    const onFocus = () => void tick()
    /**
     * Tab ẩn thì dừng hẳn heartbeat. Trước đây interval vẫn chạy nền: một
     * người mở 5 tab và để đó là 5 lần ghi Mongo mỗi nhịp, mãi mãi.
     */
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void tick()
        start()
      } else {
        stop()
      }
    }

    const leave = () => {
      try {
        void fetch(`/api/presence?deviceId=${encodeURIComponent(deviceId)}`, {
          method: "DELETE",
          keepalive: true,
        })
      } catch {
        // ignore
      }
    }

    void tick()
    start()
    window.addEventListener("focus", onFocus)
    document.addEventListener("visibilitychange", onVisibility)
    window.addEventListener("pagehide", leave)

    return () => {
      stop()
      window.removeEventListener("focus", onFocus)
      document.removeEventListener("visibilitychange", onVisibility)
      window.removeEventListener("pagehide", leave)
    }
  }, [tick, deviceId])

  // Đổi trang → cập nhật `path` hiển thị trong danh sách, không dựng lại timer
  React.useEffect(() => {
    if (deviceId) void tick()
  }, [pathname, tick, deviceId])

  const saveName = (anonymous: boolean) => {
    const name = nameDraft.trim()
    if (!anonymous && !name) return
    presenceIdentity.setProfile({
      displayName: anonymous ? "" : name,
      anonymous,
      named: true,
    })
    setNameOpen(false)
    void tick()
  }

  const value = React.useMemo<PresenceContextValue>(
    () => ({
      users,
      count: users.length,
      configured,
      selfDeviceId,
      profile,
      openNameDialog,
      named: profile.named,
      hydrated,
    }),
    [users, configured, selfDeviceId, profile, openNameDialog, hydrated]
  )

  return (
    <PresenceContext.Provider value={value}>
      {children}
      <Dialog open={nameOpen} onOpenChange={setNameOpen}>
        <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-sm">
          <div className="flex flex-col gap-4 p-6">
            <DialogHeader className="gap-1.5">
              <DialogTitle className="text-lg font-semibold tracking-tight">
                Tên trong {PRESENCE_TEAM_LABEL}
              </DialogTitle>
              <DialogDescription>
                Mọi người đều thuộc <strong>{PRESENCE_TEAM_LABEL}</strong>. Tên
                bên dưới (vd. Lê Bảo Long) chỉ hiện khi hover danh sách đang
                xem.
              </DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
              <Label htmlFor="presence-name">Tên cá nhân (khi hover)</Label>
              <Input
                id="presence-name"
                value={nameDraft}
                onChange={(e) => setNameDraft(e.target.value)}
                placeholder="Ví dụ: Lê Bảo Long"
                className="h-10 rounded-xl"
                maxLength={40}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault()
                    saveName(false)
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter className="mx-0 mb-0 border-t border-border/60 bg-muted/30 px-6 py-4 sm:justify-between">
            <Button
              type="button"
              variant="ghost"
              className="rounded-xl"
              onClick={() => saveName(true)}
            >
              Ẩn danh
            </Button>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-xl"
                onClick={() => setNameOpen(false)}
              >
                Hủy
              </Button>
              <Button
                type="button"
                className="rounded-xl"
                disabled={!nameDraft.trim()}
                onClick={() => saveName(false)}
              >
                Lưu tên
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PresenceContext.Provider>
  )
}

export function usePresence() {
  return React.useContext(PresenceContext)
}

/**
 * Presence đã sẵn sàng để các tính năng khác (vd. OnboardingTour) chạy.
 * Từ nay chỉ cần hydrate xong — người dùng KHÔNG bị chặn bởi hộp thoại
 * nhập tên nữa, mặc định là ẩn danh và có thể đổi sau.
 */
export function usePresenceReady(): boolean {
  const ctx = React.useContext(PresenceContext)
  return Boolean(ctx?.hydrated)
}

/**
 * Chip header: bấm → danh sách người đang xem; «Đổi tên» mở form tên.
 */
export function PresenceHeaderControl({ className }: { className?: string }) {
  const ctx = usePresence()
  if (!ctx) return null

  const {
    users,
    count,
    configured,
    openNameDialog,
    named,
    selfDeviceId,
    hydrated,
  } = ctx

  if (!hydrated) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        data-tour="presence"
        className={cn(
          "h-8 gap-1.5 px-2 transition-opacity duration-150 hover:opacity-80",
          className
        )}
        disabled
        aria-label="Người đang xem"
      >
        <Users data-icon="inline-start" className="size-3.5 opacity-70" />
        <span className="font-medium tracking-tight">
          {PRESENCE_TEAM_LABEL}
        </span>
        <span className="text-muted-foreground tabular-nums">—</span>
      </Button>
    )
  }

  const shown = users.slice(0, MAX_AVATARS)
  const extra = Math.max(0, count - MAX_AVATARS)
  // Luôn tính ít nhất chính mình: presence không còn cần "đăng ký" trước
  const displayCount = count > 0 ? count : 1
  const countLabel = String(displayCount)

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            type="button"
            variant="ghost"
            size="sm"
            data-tour="presence"
            className={cn(
              "h-8 gap-1.5 px-2 transition-opacity duration-150 hover:opacity-80",
              className
            )}
            aria-label={`${PRESENCE_TEAM_LABEL} — bấm xem người đang online`}
          />
        }
      >
        <Users data-icon="inline-start" className="size-3.5 opacity-70" />
        <span className="max-w-[6.5rem] truncate font-medium tracking-tight sm:max-w-none">
          {PRESENCE_TEAM_LABEL}
        </span>
        <span className="text-muted-foreground tabular-nums">{countLabel}</span>
        {shown.length > 0 ? (
          <AvatarGroup className="ml-0.5">
            {shown.map((u) => {
              const color = getPersonColor(u.deviceId)
              const person = personalLabel(u)
              const initials = u.anonymous ? "AT" : getInitials(person) || "AT"
              return (
                <Avatar key={u.deviceId} size="sm">
                  <AvatarFallback
                    className={cn(
                      "text-[10px] font-semibold",
                      color.bg,
                      color.text,
                      u.isSelf && "ring-2 ring-primary ring-offset-1"
                    )}
                  >
                    {initials}
                  </AvatarFallback>
                </Avatar>
              )
            })}
            {extra > 0 ? (
              <AvatarGroupCount className="size-6 text-[10px] font-medium">
                +{extra}
              </AvatarGroupCount>
            ) : null}
          </AvatarGroup>
        ) : null}
      </DropdownMenuTrigger>

      <DropdownMenuContent
        align="end"
        sideOffset={6}
        className="w-[min(calc(100vw-2rem),18rem)] min-w-[16rem] p-0"
      >
        <div className="px-3 py-2.5">
          <p className="text-sm font-semibold tracking-tight">
            {PRESENCE_TEAM_LABEL}
          </p>
          <p className="text-xs text-muted-foreground">
            {countLabel} đang xem
            {configured === false ? " · chỉ máy này" : ""}
          </p>
        </div>
        <DropdownMenuSeparator className="my-0" />

        <div className="scrollbar-minimal max-h-52 overflow-y-auto py-1">
          {users.length > 0 ? (
            users.map((u) => {
              const person = personalLabel(u)
              const isYou = u.isSelf || u.deviceId === selfDeviceId
              const color = getPersonColor(u.deviceId)
              const initials = u.anonymous ? "AT" : getInitials(person) || "AT"
              return (
                <div
                  key={u.deviceId}
                  className="flex items-center gap-2.5 px-3 py-2"
                >
                  <Avatar size="sm" className="shrink-0">
                    <AvatarFallback
                      className={cn(
                        "text-[10px] font-semibold",
                        color.bg,
                        color.text
                      )}
                    >
                      {initials}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm leading-tight font-medium">
                      {person}
                      {isYou ? (
                        <span className="ml-1 text-xs font-normal text-muted-foreground">
                          (bạn)
                        </span>
                      ) : null}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground">
                      {PRESENCE_TEAM_LABEL}
                      <span className="ml-1 font-mono tabular-nums opacity-80">
                        #{u.networkTag}
                      </span>
                    </p>
                  </div>
                </div>
              )
            })
          ) : (
            <p className="px-3 py-3 text-xs text-muted-foreground">
              Đang kết nối&hellip;
            </p>
          )}
        </div>

        <DropdownMenuSeparator className="my-0" />
        <div className="p-1">
          <DropdownMenuItem
            className="cursor-pointer gap-2 rounded-lg px-2.5 py-2"
            onClick={() => {
              // Đợi menu đóng rồi mở dialog tên
              window.setTimeout(() => openNameDialog(), 50)
            }}
          >
            <Pencil className="size-3.5 opacity-70" />
            {named ? "Đổi tên cá nhân" : "Đặt tên cá nhân"}
          </DropdownMenuItem>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
