import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";

import Payment from "@/models/Payment";
import { createNotification } from "@/utils/createNotification";
import { createAuditLog } from "@/lib/auditLog";

export async function PATCH(request, { params }) {
  try {
    await connectDB();

    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 },
      );
    }

    if (!["manager", "admin"].includes(session.user.role)) {
      return NextResponse.json(
        { success: false, message: "Only managers can authorize payments." },
        { status: 403 },
      );
    }

    const { id } = await params;
    const body = await request.json();

    const action = body.action;
    const reason = String(body.reason || "").trim();

    if (!["approve", "reject"].includes(action)) {
      return NextResponse.json(
        { success: false, message: "Invalid authorization action." },
        { status: 400 },
      );
    }

    if (reason.length < 10) {
      return NextResponse.json(
        {
          success: false,
          message: "Please provide a reason of at least 10 characters.",
        },
        { status: 400 },
      );
    }

    const payment = await Payment.findById(id);

    if (!payment) {
      return NextResponse.json(
        { success: false, message: "Payment not found." },
        { status: 404 },
      );
    }

    if (payment.paymentAuthorization?.status !== "pending") {
      return NextResponse.json(
        {
          success: false,
          message: "There is no pending authorization request.",
        },
        { status: 400 },
      );
    }

    if (payment.paymentStatus === "paid") {
      return NextResponse.json(
        { success: false, message: "This payment is already paid." },
        { status: 400 },
      );
    }

    const now = new Date();

    payment.paymentAuthorization.status =
      action === "approve" ? "approved" : "rejected";

    payment.paymentAuthorization.authorizedBy = session.user.id;
    payment.paymentAuthorization.authorizedAt = now;
    payment.paymentAuthorization.decisionReason = reason;

    if (action === "approve") {
      payment.paymentAuthorization.expiresAt = new Date(
        now.getTime() + 48 * 60 * 60 * 1000,
      );
    } else {
      payment.paymentAuthorization.expiresAt = null;
    }

    await payment.save();

    await createAuditLog({
      action:
        action === "approve"
          ? "authorization_approved"
          : "authorization_rejected",
      module: "payments",
      description: `Payment authorization was ${action === "approve" ? "approved" : "rejected"} for installment #${payment.installmentNumber}.`,
      user: session.user.id,
      targetId: payment._id,
      targetModel: "Payment",
      metadata: {
        targetName: `Installment #${payment.installmentNumber}`,
        authorizationStatus: payment.paymentAuthorization.status,
        decisionReason: reason,
        expiresAt: payment.paymentAuthorization.expiresAt,
      },
      request,
    });

    await createNotification({
      recipient: payment.client,
      type:
        action === "approve"
          ? "payment_authorization_approved"
          : "payment_authorization_rejected",
      title:
        action === "approve"
          ? "Payment Authorization Approved"
          : "Payment Authorization Rejected",
      message:
        action === "approve"
          ? `Your request for installment #${payment.installmentNumber} has been approved. You have 48 hours to make the payment.`
          : `Your request for installment #${payment.installmentNumber} was rejected. Reason: ${reason}`,
      link: `/client/payments/${payment._id}`,
      metadata: {
        paymentId: payment._id,
        installmentNumber: payment.installmentNumber,
        reason,
        expiresAt: payment.paymentAuthorization.expiresAt,
      },
      sendEmailNotification: true,
    });

    return NextResponse.json({
      success: true,
      message:
        action === "approve"
          ? "Payment authorization approved for 48 hours."
          : "Payment authorization rejected.",
      data: payment,
    });
  } catch (error) {
    console.error("Payment authorization decision error:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to process authorization.",
      },
      { status: 500 },
    );
  }
}
