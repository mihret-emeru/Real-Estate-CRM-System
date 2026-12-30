import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";
import Property from "@/models/Property";

import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";

import ContractRequest from "@/models/ContractRequest";
import Lead from "@/models/Lead";
import User from "@/models/User";
import { createNotification } from "@/utils/createNotification";

export async function PATCH(request, { params }) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id || session.user.role !== "agent") {
      return NextResponse.json(
        { success: false, message: "Unauthorized access." },
        { status: 401 },
      );
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid contract request ID." },
        { status: 400 },
      );
    }

    const body = await request.json();
    const { action, agentNote = "" } = body;

    if (!["forward", "reject"].includes(action)) {
      return NextResponse.json(
        { success: false, message: "Invalid review action." },
        { status: 400 },
      );
    }

    if (typeof agentNote !== "string" || agentNote.length > 1000) {
      return NextResponse.json(
        {
          success: false,
          message: "Review note must be 1000 characters or fewer.",
        },
        { status: 400 },
      );
    }

    if (action === "reject" && !agentNote.trim()) {
      return NextResponse.json(
        { success: false, message: "Please provide a reason for rejection." },
        { status: 400 },
      );
    }

    await connectDB();

    const contractRequest = await ContractRequest.findOne({
      _id: id,
      agent: session.user.id,
    }).populate("lead", "fullName client");

    if (!contractRequest) {
      return NextResponse.json(
        {
          success: false,
          message: "Request not found or not assigned to you.",
        },
        { status: 404 },
      );
    }

    if (contractRequest.workflowStatus !== "awaiting_agent_review") {
      return NextResponse.json(
        { success: false, message: "This request has already been reviewed." },
        { status: 400 },
      );
    }

    contractRequest.agentReviewedAt = new Date();
    contractRequest.agentNote = agentNote.trim();

    if (action === "forward") {
      contractRequest.workflowStatus = "pending_manager_review";
      contractRequest.forwardedToManagerAt = new Date();

      await contractRequest.save();

      const managers = await User.find({
        role: "manager",
        isActive: true,
      }).select("_id");

      await Promise.allSettled(
        managers.map((manager) =>
          createNotification({
            recipient: manager._id,
            type: "contract_request",
            title: "Client Contract Request Awaiting Review",
            message: `Agent ${session.user.name || ""} forwarded a contract request for manager review.`,
            link: "/manager/contracts/requests",
            metadata: {
              requestId: contractRequest._id.toString(),
            },
          }),
        ),
      );

      return NextResponse.json({
        success: true,
        message: "Contract request forwarded to the manager successfully.",
        data: {
          workflowStatus: contractRequest.workflowStatus,
        },
      });
    }

    contractRequest.workflowStatus = "rejected";
    contractRequest.status = "rejected";
    contractRequest.rejectionReason = agentNote.trim();

    await contractRequest.save();

    // Release the property if no other active contract request exists.
    const otherActiveRequest = await ContractRequest.exists({
      _id: { $ne: contractRequest._id },
      property: contractRequest.property,
      status: { $in: ["pending", "approved"] },
      workflowStatus: {
        $in: ["awaiting_agent_review", "pending_manager_review", "approved"],
      },
    });

    if (!otherActiveRequest) {
      await Property.updateOne(
        { _id: contractRequest.property, status: "reserved" },
        { $set: { status: "available" } },
      );
    }

    const clientId = contractRequest.lead?.client;

    if (clientId) {
      await createNotification({
        recipient: clientId,
        type: "contract_request_rejected",
        title: "Contract Request Rejected",
        message: `Your contract request was rejected by the assigned agent. Reason: ${agentNote.trim()}`,
        link: "/client/requests",
        metadata: {
          requestId: contractRequest._id.toString(),
        },
      });
    }

    return NextResponse.json({
      success: true,
      message: "Contract request rejected successfully.",
      data: {
        workflowStatus: contractRequest.workflowStatus,
      },
    });
  } catch (error) {
    console.error("Agent contract request review error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to review contract request.",
      },
      { status: 500 },
    );
  }
}
