import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { createAuditLog } from "@/lib/auditLog";
import { sendLeadInvitation } from "@/utils/sendLeadInvitation";
import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";

import Lead from "@/models/Lead";

export async function GET() {
  try {
    await connectDB();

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

    if (session.user.role !== "agent") {
      return NextResponse.json(
        {
          success: false,
          message: "Only agents can access leads.",
        },
        { status: 403 },
      );
    }

    const leads = await Lead.find()
      .populate(
        "interestedProperty",
        "title price currency propertyType status location images assignedAgent",
      )
      .populate("client", "name email phone")
      .sort({
        createdAt: -1,
      });

    return NextResponse.json({
      success: true,
      data: leads,
    });
  } catch (error) {
    console.error("Agent leads API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to load leads.",
      },
      { status: 500 },
    );
  }
}
export async function POST(request) {
  try {
    await connectDB();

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

    if (session.user.role !== "agent") {
      return NextResponse.json(
        {
          success: false,
          message: "Only agents can create manual leads.",
        },
        { status: 403 },
      );
    }

    const body = await request.json();

    const { fullName, email, phone, source, status, notes } = body;

    if (!fullName?.trim() || !email?.trim() || !phone?.trim()) {
      return NextResponse.json(
        {
          success: false,
          message: "Full name, email, and phone are required.",
        },
        { status: 400 },
      );
    }

    const allowedSources = ["phone_call", "office_visit", "referral"];

    const allowedStatuses = [
      "new",
      "contacted",
      "qualified",
      "negotiation",
      "won",
      "lost",
    ];

    if (!allowedSources.includes(source)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid lead source.",
        },
        { status: 400 },
      );
    }

    const leadStatus = status || "new";

    if (!allowedStatuses.includes(leadStatus)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid lead status.",
        },
        { status: 400 },
      );
    }

    const lead = await Lead.create({
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      source,
      status: leadStatus,
      notes: notes?.trim() || "",

      // Server-controlled fields
      createdBy: session.user.id,
      leadScore: 10,

      activities: [
        {
          type: "created",
          message: `Lead created manually by agent.`,
        },
      ],
    });
    const invitation = await sendLeadInvitation(lead);

    await createAuditLog({
      action: "created",
      module: "leads",
      description: `Lead ${lead.fullName} was created by an agent.`,
      user: session.user.id,
      targetId: lead._id,
      targetModel: "Lead",
      metadata: {
        leadName: lead.fullName,
        targetName: lead.fullName,
        email: lead.email,
        source: lead.source,
        status: lead.status,
        leadScore: lead.leadScore,
      },
      request,
    });

    return NextResponse.json(
      {
        success: true,
        message: invitation.sent
          ? "Lead created successfully. Invitation email sent."
          : "Lead created successfully, but the invitation email could not be sent.",
        invitationSent: invitation.sent,
        data: lead,
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Agent create lead API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to create lead.",
      },
      { status: 500 },
    );
  }
}
