import { NextResponse } from "next/server";
import { lab, resetLab } from "@/lib/origin";

// Used by the traffic replay only: how many tenant pages the app really rendered, by traffic class.
const off = () => new NextResponse(null, { status: 404 });
const on = () => process.env.LAB === "1"; // set by lab/run.sh; this route does not exist anywhere else

export async function GET() {
  if (!on()) return off();
  return NextResponse.json({ total: lab.total, rendered: lab.rendered, maxQueue: lab.maxQueue });
}
export async function DELETE() {
  if (!on()) return off();
  resetLab();
  return NextResponse.json({ ok: true });
}
