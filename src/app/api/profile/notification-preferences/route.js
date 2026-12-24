import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import User from "@/models/User";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Please log in." },
        { status: 401 },
      );
    }

    await connectDB();

    const user = await User.findById(session.user.id).select(
      "notificationPreferences",
    );

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        email: user.notificationPreferences?.email !== false,
        inApp: user.notificationPreferences?.inApp !== false,
      },
    });
  } catch (error) {
    console.error("Get notification preferences error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load notification preferences." },
      { status: 500 },
    );
  }
}

export async function PUT(request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Please log in." },
        { status: 401 },
      );
    }

    const body = await request.json();

    if (typeof body.email !== "boolean" || typeof body.inApp !== "boolean") {
      return NextResponse.json(
        { success: false, message: "Invalid notification preferences." },
        { status: 400 },
      );
    }

    await connectDB();

    const user = await User.findByIdAndUpdate(
      session.user.id,
      {
        $set: {
          "notificationPreferences.email": body.email,
          "notificationPreferences.inApp": body.inApp,
        },
      },
      { new: true, runValidators: true },
    ).select("notificationPreferences");

    if (!user) {
      return NextResponse.json(
        { success: false, message: "User not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      message: "Notification preferences saved successfully.",
      data: {
        email: user.notificationPreferences.email,
        inApp: user.notificationPreferences.inApp,
      },
    });
  } catch (error) {
    console.error("Save notification preferences error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to save notification preferences." },
      { status: 500 },
    );
  }
}
