// The last line: the same probe paths the Nginx config closes are refused here before any page
// code runs, for a request that reaches the app by a route nobody planned for.
import { NextResponse, type NextRequest } from "next/server";
import { rules } from "@/lib/engine";

export function proxy(request: NextRequest) {
  // The test measures Nginx alone, against an app without this check (lab/run.sh sets LAB=1).
  if (process.env.LAB === "1") return NextResponse.next();
  const path = request.nextUrl.pathname;
  if (rules.probeExtension.test(path) || rules.probePath.test(path)) {
    return new NextResponse(null, { status: 403, headers: { "Cache-Control": "no-store", "X-Refused-By": "probe-pattern" } });
  }
  return NextResponse.next();
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"] };
