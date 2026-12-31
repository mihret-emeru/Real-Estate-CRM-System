import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import Contract from "@/models/Contract";
import Payment from "@/models/Payment";
import Property from "@/models/Property";
import { createNotification } from "@/utils/createNotification";
import { createAuditLog } from "@/lib/auditLog";

export async function POST(request, { params }) {
  try {
    await connectDB();

    const session = await getServerSession(authOptions);

    if (!session?.user?.id || session.user.role !== "manager") {
      return NextResponse.json(
        { success: false, message: "Only managers can reinstate contracts." },
        { status: 403 },
      );
    }

    const { id } = await params;
    const body = await request.json();

    const contract = await Contract.findById(id);

    if (!contract) {
      return NextResponse.json(
        { success: false, message: "Contract not found." },
        { status: 404 },
      );
    }

    if (contract.status !== "cancelled") {
      return NextResponse.json(
        {
          success: false,
          message: "Only cancelled contracts can be reinstated.",
        },
        { status: 400 },
      );
    }

    const remainingBalance = Number(body.remainingBalance);
    const paymentSchedule = body.paymentSchedule;

    if (
      !Number.isFinite(remainingBalance) ||
      remainingBalance < 0 ||
      !Array.isArray(paymentSchedule) ||
      (remainingBalance > 0 && paymentSchedule.length === 0)
    ) {
      return NextResponse.json(
        {
          success: false,
          message: "Valid payment terms and schedule are required.",
        },
        { status: 400 },
      );
    }

    const scheduleTotal = paymentSchedule.reduce(
      (total, item) => total + Number(item.amount || 0),
      0,
    );

    if (Math.abs(scheduleTotal - remainingBalance) > 0.01) {
      return NextResponse.json(
        {
          success: false,
          message:
            "The installment total must equal the negotiated remaining balance.",
        },
        { status: 400 },
      );
    }

    for (const item of paymentSchedule) {
      if (
        !Number.isFinite(Number(item.amount)) ||
        Number(item.amount) <= 0 ||
        !item.dueDate ||
        Number(item.installmentNumber) < 1 ||
        Number.isNaN(new Date(item.dueDate).getTime())
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "The payment schedule contains invalid installments.",
          },
          { status: 400 },
        );
      }
    }

    const awaitingVerification = await Payment.exists({
      contract: contract._id,
      paymentStatus: { $in: ["pending_verification", "review_required"] },
    });

    if (awaitingVerification) {
      return NextResponse.json(
        {
          success: false,
          message:
            "This contract has a payment awaiting verification. Resolve it before reinstating.",
        },
        { status: 409 },
      );
    }

    const property = await Property.findById(contract.property);

    if (!property || property.status !== "available") {
      return NextResponse.json(
        {
          success: false,
          message: "The property is not available for reinstatement.",
        },
        { status: 409 },
      );
    }

    const conflictingContract = await Contract.exists({
      _id: { $ne: contract._id },
      property: contract.property,
      status: { $in: ["signed", "pending_signature"] },
    });

    if (conflictingContract) {
      return NextResponse.json(
        {
          success: false,
          message: "Another active contract already uses this property.",
        },
        { status: 409 },
      );
    }

    // Reserve the property for this reinstated contract.
    const updatedProperty = await Property.findOneAndUpdate(
      { _id: property._id, status: "available" },
      { $set: { status: "sold" } },
      { new: true },
    );

    if (!updatedProperty) {
      return NextResponse.json(
        { success: false, message: "The property is no longer available." },
        { status: 409 },
      );
    }

    try {
      // Preserve paid records. Supersede old unpaid installments.
      await Payment.updateMany(
        {
          contract: contract._id,
          paymentStatus: { $in: ["pending", "overdue", "rejected"] },
        },
        {
          $set: {
            paymentStatus: "superseded",
            penaltyStatus: "waived",
          },
        },
      );

      contract.status = "signed";
      contract.remainingBalance = remainingBalance;
      contract.paymentSchedule = paymentSchedule.map((item) => ({
        installmentNumber: Number(item.installmentNumber),
        dueDate: new Date(item.dueDate),
        amount: Number(item.amount),
        status: "pending",
        paidDate: null,
      }));

      if (body.installmentMonths !== undefined) {
        contract.installmentMonths = Number(body.installmentMonths);
      }

      if (body.paymentFrequency) {
        contract.paymentFrequency = body.paymentFrequency;
      }

      if (body.startDate) {
        contract.startDate = new Date(body.startDate);
      }

      if (body.endDate) {
        contract.endDate = new Date(body.endDate);
      }

      if (typeof body.terms === "string") {
        contract.terms = body.terms;
      }

      // Preserve cancellation history but allow a future default cycle.
      contract.defaultWarningSentAt = null;
      contract.autoCancelledAt = null;

      contract.reinstatementHistory.push({
        reinstatedAt: new Date(),
        reinstatedBy: session.user.id,
        reason: String(
          body.reason || "Reinstated under newly negotiated payment terms.",
        ),
      });

      await contract.save();

      // Create the new active installment records.
      if (contract.paymentSchedule.length > 0) {
        await Payment.insertMany(
          contract.paymentSchedule.map((item) => ({
            contract: contract._id,
            client: contract.client || null,
            lead: contract.lead || null,
            property: contract.property,
            installmentNumber: item.installmentNumber,
            dueDate: item.dueDate,
            expectedAmount: item.amount,
          })),
        );
      }
    } catch (updateError) {
      // Avoid leaving the property marked sold if reinstatement fails.
      await Property.findOneAndUpdate(
        { _id: property._id, status: "sold" },
        { $set: { status: "available" } },
      );

      throw updateError;
    }

    try {
      if (contract.client) {
        await createNotification({
          recipient: contract.client,
          type: "contract_updated",
          title: "Contract Reinstated",
          message: `Your contract ${contract.contractNumber} has been reinstated under newly negotiated payment terms.`,
          link: "/client/contracts",
          metadata: {
            contractId: contract._id,
            contractNumber: contract.contractNumber,
          },
          sendEmailNotification: true,
        });
      }
    } catch (notificationError) {
      console.error("Reinstatement notification failed:", notificationError);
    }

    await createAuditLog({
      action: "contract_reinstated",
      module: "contracts",
      description: `Contract ${contract.contractNumber} was reinstated with a new payment schedule.`,
      user: session.user.id,
      targetId: contract._id,
      targetModel: "Contract",
      metadata: {
        contractNumber: contract.contractNumber,
        remainingBalance,
        installmentCount: paymentSchedule.length,
        reason: body.reason || "",
      },
      request,
    });

    return NextResponse.json({
      success: true,
      message: "Contract reinstated successfully with a new payment schedule.",
      data: contract,
    });
  } catch (error) {
    console.error("Contract reinstatement error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to reinstate contract.",
      },
      { status: 500 },
    );
  }
}
