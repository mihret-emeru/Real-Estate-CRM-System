import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Payment from "@/models/Payment";
import { checkOverduePayment } from "@/utils/checkOverduePayments";

export async function GET(request, { params }) {
  try {
    await connectDB();

    const { contractId } = await params;

    const payments = await Payment.find({
      contract: contractId,
    })
      .populate("client", "name email phone")
      .populate("lead", "fullName email phone status")
      .populate("contract", "contractNumber status")
      .populate("property", "title")
      .populate("verifiedBy", "name email")
      .sort({ installmentNumber: 1 });
    const updatedPayments = payments.map((payment) => {
      // Keep superseded installments unchanged for historical records.
      if (payment.paymentStatus === "superseded") {
        return payment;
      }

      const status = checkOverduePayment(payment);

      if (status !== payment.paymentStatus) {
        payment.paymentStatus = status;
      }

      return payment;
    });

    return NextResponse.json({
      success: true,
      data: updatedPayments,
    });
  } catch (error) {
    console.error("Contract payments API error:", error);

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
