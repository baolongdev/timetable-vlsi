"use client"

import dynamic from "next/dynamic"
import Link from "next/link"
import {
  Calendar,
  BookOpen,
  Users,
  Building2,
  ArrowRight,
  GraduationCap,
} from "lucide-react"
import { useTheme } from "next-themes"
import { useEffect, useState } from "react"

import { ThemeToggle } from "@/components/theme-toggle"
import { Button } from "@/components/ui/button"

const PixelBlast = dynamic(
  () => import("@/components/pixel-blast/PixelBlast"),
  { ssr: false }
)

const features = [
  {
    icon: Calendar,
    title: "Thời khóa biểu",
    description:
      "Xem lịch theo từng tiết — phát hiện và cảnh báo trùng lịch tự động.",
    href: "/timetable",
    color: "from-violet-500 to-purple-600",
  },
  {
    icon: BookOpen,
    title: "Môn học",
    description:
      "Quản lý danh sách môn, nhóm lớp và đội ngũ giảng dạy theo khoa.",
    href: "/courses",
    color: "from-blue-500 to-cyan-600",
  },
  {
    icon: Users,
    title: "Giảng viên",
    description:
      "Danh sách cán bộ, MSCB, vai trò — phục vụ lọc lịch và phân công.",
    href: "/lecturers",
    color: "from-emerald-500 to-teal-600",
  },
  {
    icon: Building2,
    title: "Khoa / Tổ",
    description:
      "Nhập liệu từ Excel, tự động phân tách theo khoa và tổ chuyên môn.",
    href: "/departments",
    color: "from-orange-500 to-amber-600",
  },
]

export default function LandingPage() {
  const { resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const isDark = mounted && resolvedTheme === "dark"
  const pixelColor = isDark ? "#c4b5fd" : "#6d28d9"
  return (
    <div className="relative min-h-dvh overflow-hidden bg-background">
      {/* PixelBlast Background */}
      <div className="absolute inset-0 z-0">
        <PixelBlast
          key={isDark ? "dark" : "light"}
          variant="circle"
          pixelSize={5}
          color={pixelColor}
          patternScale={3}
          patternDensity={1.1}
          pixelSizeJitter={0.4}
          enableRipples
          rippleSpeed={0.35}
          rippleThickness={0.12}
          rippleIntensityScale={1.2}
          liquid={false}
          liquidStrength={0.1}
          liquidRadius={1.1}
          liquidWobbleSpeed={4.5}
          speed={0.5}
          edgeFade={0.08}
          transparent
          className="opacity-70 dark:opacity-40"
        />
      </div>

      {/* Header */}
      <header className="pointer-events-auto relative z-20 flex items-center justify-between px-6 py-4 md:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <GraduationCap className="h-4.5 w-4.5" />
          </div>
          <span className="text-sm font-semibold tracking-tight">
            Schedule Master
          </span>
        </Link>

        <div className="flex items-center gap-1">
          <span data-tour="theme-toggle" className="inline-flex">
            <ThemeToggle className="transition-opacity duration-150 hover:opacity-80" />
          </span>
          <Button
            render={<Link href="/timetable" />}
            size="sm"
            nativeButton={false}
            className="gap-1.5 rounded-lg px-3"
          >
            <Calendar className="h-3.5 w-3.5" />
            Vào hệ thống
          </Button>
        </div>
      </header>

      {/* Content */}
      <div className="pointer-events-none relative z-10 flex min-h-[calc(100dvh-140px)] flex-col items-center justify-center px-4 select-none sm:px-6">
        {/* Hero */}
        <div className="mx-auto max-w-3xl text-center">
          <h1 className="pointer-events-auto mb-4 text-4xl font-bold tracking-tight sm:text-5xl md:text-6xl">
            Schedule Master
          </h1>

          <p className="pointer-events-auto mx-auto mb-8 max-w-xl text-lg text-muted-foreground sm:text-xl">
            Hệ thống quản lý thời khóa biểu học kỳ — phân công giảng dạy, tổ
            chức môn học và lịch bảo vệ đồ án trên nền tảng duy nhất.
          </p>

          <div className="pointer-events-auto flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Button
              render={<Link href="/timetable" />}
              size="lg"
              nativeButton={false}
              className="gap-2 rounded-xl px-8"
            >
              <Calendar className="h-4 w-4" />
              Xem lịch học
              <ArrowRight className="h-4 w-4" />
            </Button>
            <Button
              render={<Link href="/departments" />}
              variant="outline"
              size="lg"
              nativeButton={false}
              className="rounded-xl px-8"
            >
              <Building2 className="h-4 w-4" />
              Bắt đầu
            </Button>
          </div>
        </div>

        {/* Feature Cards */}
        <div className="pointer-events-auto mx-auto mt-16 grid max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {features.map((f) => (
            <Link
              key={f.href}
              href={f.href}
              className="group relative overflow-hidden rounded-2xl border border-border/30 bg-background/30 p-5 backdrop-blur-sm transition-all hover:border-border hover:bg-background/50 hover:shadow-lg hover:shadow-primary/5"
            >
              <div
                className={`mb-3 inline-flex rounded-xl bg-gradient-to-br p-2.5 text-white ${f.color}`}
              >
                <f.icon className="h-5 w-5" />
              </div>
              <h3 className="mb-1.5 text-sm font-semibold">{f.title}</h3>
              <p className="text-xs leading-relaxed text-muted-foreground">
                {f.description}
              </p>
              <ArrowRight className="absolute bottom-4 right-4 h-4 w-4 text-muted-foreground/50 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground" />
            </Link>
          ))}
        </div>
      </div>

      {/* Footer */}
      <footer className="pointer-events-auto relative z-10 border-t border-border/30 bg-background/30 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-6 sm:flex-row md:px-8">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <GraduationCap className="h-3.5 w-3.5" />
            </div>
            <span className="text-xs text-muted-foreground">
              © {new Date().getFullYear()} Schedule Master · Khoa Kỹ thuật Máy
              tính — Đại học Bách Khoa
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs text-muted-foreground">
            <Link
              href="/councils"
              className="transition-colors hover:text-foreground"
            >
              Lịch hội đồng
            </Link>
            <Link
              href="/departments"
              className="transition-colors hover:text-foreground"
            >
              Phân khoa
            </Link>
          </div>
        </div>
      </footer>
    </div>
  )
}
