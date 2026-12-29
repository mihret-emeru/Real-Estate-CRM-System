import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Lead from "@/models/Lead";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createAuditLog } from "@/lib/auditLog";
import { sendLeadInvitation } from "@/utils/sendLeadInvitation";

export async function POST(request) {
  try {
    await connectDB();

    const body = await request.json();

    const leadData = {
      ...body,

      activities: [
        {
          type: "created",
          message: `Lead created from ${body.source}`,
        },
      ],
    };

    console.log(leadData);

    const lead = await Lead.create(leadData);

    // Send the registration invitation without losing the created Lead
    // if the email service is unavailable.
    const invitation = await sendLeadInvitation(lead);

    const session = await getServerSession(authOptions);
    await createAuditLog({
      action: "created",
      module: "leads",
      description: `Lead ${lead.fullName} was created.`,
      user: session?.user?.id || null,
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

    console.log(lead);

    return NextResponse.json(
      {
        success: true,
        message: invitation.sent
          ? "Lead created successfully. Invitation email sent."
          : "Lead created successfully, but the invitation email could not be sent.",
        invitationSent: invitation.sent,
        data: lead,
      },
      {
        status: 201,
      },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error.message,
      },
      {
        status: 500,
      },
    );
  }
}
export async function GET() {
  try {
    await connectDB();

    const leads = await Lead.find()
      .populate("client", "name email")
      .populate("interestedProperty", "title price")
      .sort({ createdAt: -1 });

    return NextResponse.json(
      {
        success: true,
        data: leads,
      },
      {
        status: 200,
      },
    );
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        message: error.message,
      },
      {
        status: 500,
      },
    );
  }
}
