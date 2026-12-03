import { NextResponse } from "next/server"

/** Password confirmation has been removed from the app. */
export async function POST() {
  return NextResponse.json({ error: "policy_disabled" }, { status: 410 })
}
