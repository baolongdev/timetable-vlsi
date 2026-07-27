/**
 * Hằng dùng chung giữa server (lib/dept-policy.ts) và client
 * (lib/dept-policy-client.ts). File này KHÔNG chứa secret nên an toàn
 * khi bundle về client.
 */
export const POLICY_PASSWORD_HEADER = "x-policy-password"
