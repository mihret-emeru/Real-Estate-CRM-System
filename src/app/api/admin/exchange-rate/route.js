import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import { getUsdToEtbRate } from "@/lib/exchangeRate";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        {
          success: false,
          message: "Unauthorized.",
        },
        { status: 401 },
      );
    }

    if (session.user.role !== "admin") {
      return NextResponse.json(
        {
          success: false,
          message: "Only administrators can access exchange-rate settings.",
        },
        { status: 403 },
      );
    }

    const exchangeRate = await getUsdToEtbRate();

    return NextResponse.json({
      success: true,
      data: exchangeRate,
    });
  } catch (error) {
    console.error("Exchange rate API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to retrieve exchange rate.",
      },
      { status: 500 },
    );
  }
}
