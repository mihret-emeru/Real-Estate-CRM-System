import { NextResponse } from "next/server";
import { processOverduePenalties } from "@/utils/processOverduePenalties";
import { processDefaultWarnings } from "@/utils/processDefaultWarnings";
import { processContractCancellations } from "@/utils/processContractCancellations";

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

    const penaltyResults = await processOverduePenalties();
    const warningResults = await processDefaultWarnings();
    const cancellationResults = await processContractCancellations();

    return NextResponse.json({
      success: true,
      message:
        "Overdue penalty, default warning, and cancellation processing completed.",
      results: {
        penalties: penaltyResults,
        defaultWarnings: warningResults,
        cancellations: cancellationResults,
      },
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
