import "server-only"

import { createHash, timingSafeEqual } from "node:crypto"

/**
 * Mật khẩu bắt buộc để gửi email lịch dạy (biến `CALENDAR_SEND_PASSWORD`).
 * Chưa đặt biến → không ai gửi được.
 */
export function sendPasswordConfigured(): boolean {
  return Boolean(process.env.CALENDAR_SEND_PASSWORD?.trim())
}

const digest = (v: string) => createHash("sha256").update(v, "utf8").digest()

export function checkSendPassword(input: unknown): boolean {
  const expected = process.env.CALENDAR_SEND_PASSWORD?.trim()
  if (!expected || typeof input !== "string" || !input) return false
  return timingSafeEqual(digest(input.trim()), digest(expected))
}
