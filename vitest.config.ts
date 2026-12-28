import { defineConfig } from "vitest/config"

/**
 * Vitest thay vì `node:test`: mọi module cần test đều import qua alias `@/*`
 * (tsconfig.json → paths), mà alias đó không phải subpath `imports` hợp lệ
 * của Node — dùng node:test sẽ phải tự viết resolver. Vite 7 phân giải
 * tsconfig paths sẵn qua `resolve.tsconfigPaths`.
 *
 * environment "node": các module được pin đều là hàm thuần, không cần DOM.
 * Không dùng Playwright/E2E: rủi ro nằm ở hàm thuần xử lý buffer .xlsx, mà
 * `xlsx` đọc ArrayBuffer ngay trong Node.
 */
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    environment: "node",
    include: ["{app,lib,components,data,hooks}/**/*.test.ts"],
  },
})
