import { NextResponse } from "next/server";
import { processOverduePenalties } from "@/utils/processOverduePenalties";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
      return NextResponse.json(
        { success: false, message: "CRON_SECRET is not configured." },
        { status: 500 },
      );
    }

    const authorization = request.headers.get("authorization");

    if (authorization !== `Bearer ${cronSecret}`) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 },
      );
    }

    const results = await processOverduePenalties();

    return NextResponse.json({
      success: true,
      message: "Overdue penalty processing completed.",
      results,
    });
  } catch (error) {
    console.error("Overdue penalty cron error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Overdue penalty processing failed.",
      },
      { status: 500 },
    );
  }
}
