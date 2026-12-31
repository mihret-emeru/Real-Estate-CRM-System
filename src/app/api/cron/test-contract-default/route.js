import { NextResponse } from "next/server";
import { processDefaultWarnings } from "@/utils/processDefaultWarnings";
import { processContractCancellations } from "@/utils/processContractCancellations";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const TEST_CONTRACT_ID = "6a8ff1cfeb2142c8da1aa643";

export async function POST(request) {
  try {
    const cronSecret = process.env.CRON_SECRET;

    if (
      !cronSecret ||
      request.headers.get("authorization") !== `Bearer ${cronSecret}`
    ) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 },
      );
    }

    const { stage } = await request.json();

    if (stage === "warning") {
      const result = await processDefaultWarnings({
        contractId: TEST_CONTRACT_ID,
        now: new Date("2026-12-31T23:59:59.999Z"),
      });

      return NextResponse.json({
        success: true,
        stage: "75-day warning",
        result,
      });
    }

    if (stage === "cancellation") {
      const result = await processContractCancellations({
        contractId: TEST_CONTRACT_ID,
        now: new Date("2027-01-16T00:00:00.000Z"),
      });

      return NextResponse.json({
        success: true,
        stage: "90-day cancellation",
        result,
      });
    }

    return NextResponse.json(
      { success: false, message: "Invalid test stage." },
      { status: 400 },
    );
  } catch (error) {
    console.error("Contract default test error:", error);

    return NextResponse.json(
      { success: false, message: error.message },
      { status: 500 },
    );
  }
}
