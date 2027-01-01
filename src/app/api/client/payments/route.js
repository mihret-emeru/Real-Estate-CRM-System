import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";

import Payment from "@/models/Payment";
import Contract from "@/models/Contract";
import { checkOverduePayment } from "@/utils/checkOverduePayments";
import { getPaymentRestriction } from "@/utils/paymentAuthorization";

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

    if (session.user.role !== "client") {
      return NextResponse.json(
        {
          success: false,
          message: "Only clients can access their payments.",
        },
        { status: 403 },
      );
    }

    /*
     * IMPORTANT:
     * Only retrieve payments belonging to
     * the logged-in client.
     */
    const payments = await Payment.find({
      client: session.user.id,
      paymentStatus: { $ne: "superseded" },
    })
      .populate("contract", "contractNumber status")
      .populate("property", "title price currency")
      .populate("verifiedBy", "name email")
      .sort({ dueDate: 1 });

    /*
     * Only show payments for contracts that have been signed.
     * Completed contracts remain visible for payment history.
     */
    const signedContractPayments = payments.filter((payment) =>
      ["signed", "completed"].includes(payment.contract?.status),
    );

    /*
     * Update overdue statuses only for visible payments.
     */
    const updatedPayments = signedContractPayments.map((payment) => {
      const currentStatus = checkOverduePayment(payment);

      if (currentStatus !== payment.paymentStatus) {
        payment.paymentStatus = currentStatus;
      }

      const restriction = getPaymentRestriction({
        ...payment.toObject(),
        paymentStatus: currentStatus,
      });

      return {
        ...payment.toObject(),
        paymentStatus: currentStatus,
        daysOverdue: restriction.daysOverdue,
        penaltyAmount: restriction.penaltyAmount,
        penaltyApplied: restriction.penaltyApplied,
        outstandingAmount: restriction.outstanding,
        canPay: restriction.canPay,
        paymentRestricted: restriction.restricted,
      };
    });

    /*
     * Calculate summary.
     */
    const totalExpected = updatedPayments.reduce(
      (total, payment) => total + Number(payment.expectedAmount || 0),
      0,
    );

    const totalPaid = updatedPayments.reduce(
      (total, payment) => total + Number(payment.paidAmount || 0),
      0,
    );

    const outstandingBalance = updatedPayments.reduce(
      (total, payment) => total + Number(payment.outstandingAmount || 0),
      0,
    );
    const totalPenalties = updatedPayments.reduce(
      (total, payment) => total + Number(payment.penaltyAmount || 0),
      0,
    );

    const totalPayments = updatedPayments.length;

    const paidPayments = updatedPayments.filter(
      (payment) => payment.paymentStatus === "paid",
    ).length;

    const pendingPayments = updatedPayments.filter(
      (payment) => payment.paymentStatus === "pending",
    ).length;

    const pendingVerificationPayments = updatedPayments.filter(
      (payment) => payment.paymentStatus === "pending_verification",
    ).length;

    const reviewRequiredPayments = updatedPayments.filter(
      (payment) => payment.paymentStatus === "review_required",
    ).length;

    /*
     * Find the next payment.
     *
     * Priority:
     * pending / overdue
     * earliest due date
     */
    const payablePayments = updatedPayments
      .filter(
        (payment) =>
          payment.paymentStatus === "pending" ||
          payment.paymentStatus === "overdue",
      )
      .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

    const nextPayment = payablePayments[0] || null;
    return NextResponse.json(
      {
        success: true,
        data: updatedPayments,
        summary: {
          totalExpected,
          totalPaid,
          outstandingBalance,
          totalPenalties,
          totalPayments,
          paidPayments,
          pendingPayments,
          pendingVerificationPayments,
          reviewRequiredPayments,
        },
        nextPayment,
      },
      {
        headers: {
          "Cache-Control": "no-store, no-cache, must-revalidate",
        },
      },
    );
  } catch (error) {
    console.error("Client payments API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message,
      },
      { status: 500 },
    );
  }
}
