"use client"

import * as React from "react"
import Link from "next/link"
import { BookOpen, ExternalLink } from "lucide-react"

import { Badge } from "@/components/ui/badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  type Council,
  type CouncilTopic,
  type CouncilStudent,
  type CouncilPerson,
} from "@/types/council"

function StudentRow({ student }: { student: CouncilStudent }) {
  return (
    <span className="flex items-baseline gap-2">
      <span className="font-mono text-[11px] tabular-nums opacity-60">
        {student.studentId}
      </span>
      <span className="truncate">{student.name}</span>
      {student.program ? (
        <span className="shrink-0 text-[11px] text-muted-foreground">
          {student.program}
        </span>
      ) : null}
    </span>
  )
}

function PersonLink({ person }: { person: CouncilPerson }) {
  return (
    <Link
      href={`/councils/${person.staffId}`}
      className="inline-flex items-center gap-1 hover:text-foreground hover:underline"
    >
      {person.display}
      <ExternalLink className="size-2.5 opacity-40" />
    </Link>
  )
}

function TopicItem({ topic, index }: { topic: CouncilTopic; index: number }) {
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border/50 p-3">
      <div className="flex items-start gap-2">
        <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-muted text-[11px] font-medium">
          {index + 1}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            {topic.code ? (
              <Badge variant="outline" className="border-violet-500/40 bg-violet-500/10 font-mono text-[10px] text-violet-700 dark:text-violet-400">
                {topic.code}
              </Badge>
            ) : null}
            <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-[10px] text-amber-700 dark:text-amber-400">
              {topic.language}
            </Badge>
          </div>
          <p className="mt-1 text-sm font-medium leading-snug">
            {topic.title || "Chưa có tiêu đề"}
          </p>
        </div>
      </div>

      {topic.students.length > 0 ? (
        <div className="flex flex-col gap-0.5 pl-7 text-xs text-muted-foreground">
          <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
            Sinh viên
          </span>
          {topic.students.map((s) => (
            <StudentRow key={s.studentId} student={s} />
          ))}
        </div>
      ) : null}

      <div className="flex flex-wrap gap-x-4 gap-y-1 pl-7 text-xs text-muted-foreground">
        {topic.supervisors.length > 0 ? (
          <span>
            <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
              GVHD:{" "}
            </span>
            {topic.supervisors.map((s, i) => (
              <span key={s.staffId}>
                {i > 0 ? ", " : ""}
                <PersonLink person={s} />
              </span>
            ))}
          </span>
        ) : null}
        {topic.reviewer ? (
          <span>
            <span className="text-[11px] font-medium text-violet-600 dark:text-violet-400">
              Phản biện:{" "}
            </span>
            <PersonLink person={topic.reviewer} />
          </span>
        ) : null}
      </div>

      {topic.note ? (
        <p className="pl-7 text-[11px] italic text-muted-foreground/70">
          <span className="font-semibold not-italic text-muted-foreground/90">Ghi chú: </span>
          {topic.note}
        </p>
      ) : null}
    </div>
  )
}

export function CouncilTopicDialog({
  council,
  triggerClassName,
}: {
  council: Council
  triggerClassName?: string
}) {
  return (
    <Dialog>
      <DialogTrigger
        nativeButton={false}
        render={
          <Badge
            variant="secondary"
            className={`font-mono text-[11px] tabular-nums cursor-pointer hover:bg-accent ${triggerClassName ?? ""}`}
          />
        }
      >
        {council.topics.length} đề tài
      </DialogTrigger>
      <DialogContent className="gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <div className="flex flex-col gap-4 p-6">
          <DialogHeader className="gap-1.5">
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="size-4" />
              Đề tài bảo vệ
            </DialogTitle>
            <DialogDescription className="truncate">
              {council.name} · {council.topics.length} đề tài
            </DialogDescription>
          </DialogHeader>

          <div className="scrollbar-minimal flex max-h-[50vh] flex-col gap-2 overflow-y-auto pr-1">
            {council.topics.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Không có đề tài nào.
              </p>
            ) : (
              council.topics.map((t, i) => (
                <TopicItem key={t.code || i} topic={t} index={i} />
              ))
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
