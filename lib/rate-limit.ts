import "server-only"

/**
 * Rate limit sliding-window trong bộ nhớ process.
 *
 * Đủ cho một app nội bộ chạy trên vài instance serverless: kẻ brute-force
 * vẫn bị chặn trên từng instance, và số instance là hữu hạn. Nếu sau này
 * cần chính xác tuyệt đối thì thay backend bằng Mongo/Redis, giữ nguyên API.
 */
type Bucket = { hits: number[] }

type RateLimitGlobal = {
  __vlsiRateLimit?: Map<string, Bucket>
}

function getBuckets(): Map<string, Bucket> {
  const g = globalThis as unknown as RateLimitGlobal
  if (!g.__vlsiRateLimit) g.__vlsiRateLimit = new Map()
  return g.__vlsiRateLimit
}

export type RateLimitResult = {
  ok: boolean
  /** Số lần còn lại trong cửa sổ hiện tại */
  remaining: number
  /** Giây phải chờ trước khi thử lại (chỉ có ý nghĩa khi ok = false) */
  retryAfter: number
}

/**
 * @param key     Định danh người gọi (nên là hash IP, không phải IP thô)
 * @param limit   Số request tối đa trong cửa sổ
 * @param windowMs Độ dài cửa sổ
 * @param opts.peek Chỉ kiểm tra, không tính lần gọi này
 */
export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
  opts: { peek?: boolean } = {}
): RateLimitResult {
  const buckets = getBuckets()
  const now = Date.now()
  const from = now - windowMs

  const bucket = buckets.get(key) ?? { hits: [] }
  // Bỏ các lần gọi đã ra khỏi cửa sổ
  bucket.hits = bucket.hits.filter((t) => t > from)

  if (bucket.hits.length >= limit) {
    buckets.set(key, bucket)
    const oldest = bucket.hits[0] ?? now
    return {
      ok: false,
      remaining: 0,
      retryAfter: Math.max(1, Math.ceil((oldest + windowMs - now) / 1000)),
    }
  }

  if (!opts.peek) bucket.hits.push(now)
  buckets.set(key, bucket)

  // Dọn map định kỳ để không phình vô hạn
  if (buckets.size > 5_000) {
    for (const [k, b] of buckets) {
      if (b.hits.every((t) => t <= from)) buckets.delete(k)
    }
  }

  return { ok: true, remaining: limit - bucket.hits.length, retryAfter: 0 }
}
