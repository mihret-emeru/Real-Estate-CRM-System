import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";

import Payment from "@/models/Payment";
import User from "@/models/User";

import { getPaymentRestriction } from "@/utils/paymentAuthorization";
import { createNotification } from "@/utils/createNotification";
import { createAuditLog } from "@/lib/auditLog";

export async function POST(request, { params }) {
  try {
    await connectDB();

    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 },
      );
    }

    if (session.user.role !== "client") {
      return NextResponse.json(
        { success: false, message: "Only clients can request authorization." },
        { status: 403 },
      );
    }

    const { id } = await params;

    const body = await request.json();
    const reason = String(body.reason || "").trim();

    if (reason.length < 10) {
      return NextResponse.json(
        {
          success: false,
          message: "Please explain your request using at least 10 characters.",
        },
        { status: 400 },
      );
    }

    const payment = await Payment.findOne({
      _id: id,
      client: session.user.id,
      paymentStatus: { $ne: "superseded" },
    });

    if (!payment) {
      return NextResponse.json(
        { success: false, message: "Payment not found." },
        { status: 404 },
      );
    }

    if (
      ["paid", "pending_verification", "review_required"].includes(
        payment.paymentStatus,
      )
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "This payment cannot currently request authorization.",
        },
        { status: 400 },
      );
    }

    const restriction = getPaymentRestriction(payment);

    if (!restriction.restricted) {
      return NextResponse.json(
        {
          success: false,
          message: "This payment has not reached the 10-day restriction.",
        },
        { status: 400 },
      );
    }

    if (restriction.authorizationActive) {
      return NextResponse.json(
        {
          success: false,
          message: "Your payment is already authorized.",
        },
        { status: 400 },
      );
    }

    if (payment.paymentAuthorization?.status === "pending") {
      return NextResponse.json(
        {
          success: false,
          message: "Your authorization request is already pending.",
        },
        { status: 400 },
      );
    }

    payment.paymentAuthorization = {
      status: "pending",
      requestedAt: new Date(),
      requestReason: reason,
      authorizedBy: null,
      authorizedAt: null,
      expiresAt: null,
      decisionReason: "",
    };

    await payment.save();

    await createAuditLog({
      action: "authorization_requested",
      module: "payments",
      description: `Client requested payment authorization for installment #${payment.installmentNumber}.`,
      user: session.user.id,
      targetId: payment._id,
      targetModel: "Payment",
      metadata: {
        targetName: `Installment #${payment.installmentNumber}`,
        paymentStatus: payment.paymentStatus,
        authorizationStatus: "pending",
        requestReason: reason,
      },
      request,
    });

    const managers = await User.find({
      role: { $in: ["manager", "admin"] },
      isActive: true,
    }).select("_id");

    for (const manager of managers) {
      await createNotification({
        recipient: manager._id,
        type: "payment_authorization_requested",
        title: "Payment Authorization Requested",
        message: `A client requested authorization for installment #${payment.installmentNumber}.`,
        link: `/manager/payments/${payment._id}`,
        metadata: {
          paymentId: payment._id,
          installmentNumber: payment.installmentNumber,
        },
        sendEmailNotification: true,
      });
    }

    return NextResponse.json({
      success: true,
      message: "Authorization request submitted successfully.",
      data: payment,
    });
  } catch (error) {
    console.error("Payment authorization request error:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to request authorization.",
      },
      { status: 500 },
    );
  }
}
