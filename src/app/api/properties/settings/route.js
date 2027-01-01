import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { getPropertySettings } from "@/lib/propertySettings";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user || !["admin", "manager"].includes(session.user.role)) {
      return NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      );
    }

    const settings = await getPropertySettings();

    return NextResponse.json({
      success: true,
      data: settings,
    });
  } catch (error) {
    console.error("Failed to load property settings:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load property settings" },
      { status: 500 },
    );
  }
}
