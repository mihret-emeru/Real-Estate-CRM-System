import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Lead from "@/models/Lead";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createAuditLog } from "@/lib/auditLog";

export async function GET(request, { params }) {
  const { id } = await params;

  try {
    await connectDB();

    const lead = await Lead.findById(id)
      .populate("client", "name email")
      .populate("interestedProperty", "title price");

    if (!lead) {
      return NextResponse.json(
        {
          success: false,
          message: "Lead not found",
        },
        {
          status: 404,
        },
      );
    }

    return NextResponse.json({
      success: true,
      data: lead,
    });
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
export async function PUT(request, { params }) {
  const { id } = await params;

  try {
    await connectDB();

    const body = await request.json();

    // Get current lead
    const existingLead = await Lead.findById(id);
    const session = await getServerSession(authOptions);

    const previousValues = {
      status: existingLead.status,
      leadScore: existingLead.leadScore,
      notes: existingLead.notes,
      interestedProperty: existingLead.interestedProperty?.toString() || null,
      fullName: existingLead.fullName,
      email: existingLead.email,
      phone: existingLead.phone,
      source: existingLead.source,
    };

    if (!existingLead) {
      return NextResponse.json(
        {
          success: false,
          message: "Lead not found",
        },
        {
          status: 404,
        },
      );
    }

    // Copy existing activities
    const activities = [...existingLead.activities];
    if (body.status && body.status !== existingLead.status) {
      activities.push({
        type: "status_change",
        message: `Status changed from "${existingLead.status}" to "${body.status}"`,
        oldValue: existingLead.status,
        newValue: body.status,
        createdAt: new Date(),
      });
    }

    if (body.notes !== undefined && body.notes !== existingLead.notes) {
      activities.push({
        type: "note",
        message: "Notes updated",
        oldValue: existingLead.notes,
        newValue: body.notes,
      });
    }
    const updatedLead = await Lead.findByIdAndUpdate(
      id,
      {
        ...body,
        activities,
      },
      {
        new: true,
        runValidators: true,
      },
    );

    const changes = [];

    for (const field of Object.keys(previousValues)) {
      const newValue =
        field === "interestedProperty"
          ? updatedLead.interestedProperty?.toString() || null
          : updatedLead[field];

      if (String(previousValues[field] ?? "") !== String(newValue ?? "")) {
        changes.push(field);
      }
    }

    if (changes.length > 0) {
      const action = changes.includes("status") ? "status_changed" : "updated";

      await createAuditLog({
        action,
        module: "leads",
        description: `Lead ${updatedLead.fullName} was updated. Changed fields: ${changes.join(", ")}.`,
        user: session?.user?.id || null,
        targetId: updatedLead._id,
        targetModel: "Lead",
        metadata: {
          leadName: updatedLead.fullName,
          email: updatedLead.email,
          changedFields: changes,
          previousStatus: previousValues.status,
          newStatus: updatedLead.status,
        },
        request,
      });
    }

    if (!updatedLead) {
      return NextResponse.json(
        {
          success: false,
          message: "Lead not found",
        },
        {
          status: 404,
        },
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: updatedLead,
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
export async function DELETE(request, { params }) {
  const { id } = await params;

  try {
    await connectDB();

    const deletedLead = await Lead.findByIdAndDelete(id);

    if (deletedLead) {
      const session = await getServerSession(authOptions);

      await createAuditLog({
        action: "deleted",
        module: "leads",
        description: `Lead ${deletedLead.fullName} was deleted.`,
        user: session?.user?.id || null,
        targetId: deletedLead._id,
        targetModel: "Lead",
        metadata: {
          leadName: deletedLead.fullName,
          targetName: deletedLead.fullName,
          email: deletedLead.email,
          source: deletedLead.source,
          status: deletedLead.status,
        },
        request,
      });
    }

    if (!deletedLead) {
      return NextResponse.json(
        {
          success: false,
          message: "Lead not found",
        },
        {
          status: 404,
        },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Lead deleted successfully",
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
