import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";

import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";

import ContractRequest from "@/models/ContractRequest";
import Contract from "@/models/Contract";
import Lead from "@/models/Lead";
import Property from "@/models/Property";
import { createNotification } from "@/utils/createNotification";
import User from "@/models/User";

export async function GET(request, { params }) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized access." },
        { status: 401 },
      );
    }

    if (!["manager", "admin"].includes(session.user.role)) {
      return NextResponse.json(
        { success: false, message: "Access denied." },
        { status: 403 },
      );
    }

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid contract request ID." },
        { status: 400 },
      );
    }

    await connectDB();

    const contractRequest = await ContractRequest.findById(id)
      .populate("agent", "name fullName email phone")
      .populate("lead", "fullName email phone status")
      .populate("property", "title price currency propertyType location")
      .populate("reviewedBy", "name fullName")
      .populate("contract", "contractNumber status")
      .lean();

    if (!contractRequest) {
      return NextResponse.json(
        { success: false, message: "Contract request not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data: contractRequest,
    });
  } catch (error) {
    console.error("Contract request details error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to fetch contract request details.",
      },
      { status: 500 },
    );
  }
}

export async function PATCH(request, { params }) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized access." },
        { status: 401 },
      );
    }

    if (!["manager", "admin"].includes(session.user.role)) {
      return NextResponse.json(
        { success: false, message: "Access denied." },
        { status: 403 },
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
    const { action, rejectionReason } = body;

    if (!["approve", "reject"].includes(action)) {
      return NextResponse.json(
        { success: false, message: "Invalid review action." },
        { status: 400 },
      );
    }

    if (
      action === "reject" &&
      (typeof rejectionReason !== "string" || !rejectionReason.trim())
    ) {
      return NextResponse.json(
        { success: false, message: "Please provide a rejection reason." },
        { status: 400 },
      );
    }

    await connectDB();

    const contractRequest = await ContractRequest.findById(id);

    if (!contractRequest) {
      return NextResponse.json(
        { success: false, message: "Contract request not found." },
        { status: 404 },
      );
    }

    // Only requests forwarded by the agent can be reviewed by managers.
    if (contractRequest.workflowStatus !== "pending_manager_review") {
      return NextResponse.json(
        {
          success: false,
          message:
            "This request has not been forwarded by the agent for manager review.",
        },
        { status: 400 },
      );
    }

    if (contractRequest.status !== "pending") {
      return NextResponse.json(
        {
          success: false,
          message: "This request has already been reviewed.",
        },
        { status: 400 },
      );
    }

    const approved = action === "approve";

    contractRequest.status = approved ? "approved" : "rejected";
    contractRequest.workflowStatus = approved ? "approved" : "rejected";
    contractRequest.reviewedBy = session.user.id;
    contractRequest.reviewedAt = new Date();
    contractRequest.rejectionReason = approved ? "" : rejectionReason.trim();

    await contractRequest.save();
    // Release the property when the manager rejects the request.
    if (!approved) {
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
    }

    // Find the client associated with this contract request.
    const lead = await Lead.findById(contractRequest.lead)
      .select("client fullName")
      .lean();

    const agent = await User.findById(contractRequest.agent)
      .select("_id")
      .lean();

    const notifications = [];

    const notificationType = approved
      ? "contract_request_approved"
      : "contract_request_rejected";

    const notificationTitle = approved
      ? "Contract Request Approved"
      : "Contract Request Rejected";

    const notificationMessage = approved
      ? "Your contract request has been approved by the manager. The next step is contract preparation."
      : `Your contract request was rejected by the manager. Reason: ${rejectionReason.trim()}`;

    // Notify the client.
    if (lead?.client) {
      notifications.push(
        createNotification({
          recipient: lead.client,
          type: notificationType,
          title: notificationTitle,
          message: notificationMessage,
          link: "/client/requests",
          metadata: {
            requestId: contractRequest._id.toString(),
            status: contractRequest.status,
          },
        }),
      );
    }

    // Notify the assigned agent.
    if (agent) {
      notifications.push(
        createNotification({
          recipient: agent._id,
          type: notificationType,
          title: notificationTitle,
          message: approved
            ? "The manager approved your contract request."
            : `The manager rejected your contract request. Reason: ${rejectionReason.trim()}`,
          link: "/agent/contract-requests",
          metadata: {
            requestId: contractRequest._id.toString(),
            status: contractRequest.status,
          },
        }),
      );
    }

    const notificationResults = await Promise.allSettled(notifications);

    const failedNotifications = notificationResults.filter(
      (result) => result.status === "rejected",
    );

    if (failedNotifications.length > 0) {
      console.error(
        "Some contract decision notifications failed:",
        failedNotifications,
      );
    }

    return NextResponse.json({
      success: true,
      message: approved
        ? "Contract request approved successfully."
        : "Contract request rejected successfully.",
      data: {
        _id: contractRequest._id,
        status: contractRequest.status,
        workflowStatus: contractRequest.workflowStatus,
        reviewedAt: contractRequest.reviewedAt,
      },
    });
  } catch (error) {
    console.error("Contract request review error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to review contract request.",
      },
      { status: 500 },
    );
  }
}
