import { NextResponse } from "next/server";
import connectDB from "@/lib/mongodb";
import Contract from "@/models/Contract";
import Property from "@/models/Property";
import { createNotification } from "@/utils/createNotification";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createAuditLog } from "@/lib/auditLog";
import Payment from "@/models/Payment";

export async function GET(request, { params }) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);

    const { id } = await params;

    console.log("Contract ID:", id);

    const contract = await Contract.findById(id)
      .populate("client", "name email phone")
      .populate("lead", "fullName email phone status")
      .populate("property", "title price currency")
      .populate("manager", "name email");

    console.log(contract);

    if (!contract) {
      return NextResponse.json(
        {
          success: false,
          message: "Contract not found",
        },
        {
          status: 404,
        },
      );
    }

    return NextResponse.json({
      success: true,
      data: contract,
    });
  } catch (error) {
    console.error(error);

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
  try {
    await connectDB();

    const session = await getServerSession(authOptions);

    const { id } = await params;

    const body = await request.json();

    const contract = await Contract.findById(id);

    if (!contract) {
      return NextResponse.json(
        {
          success: false,
          message: "Contract not found",
        },
        {
          status: 404,
        },
      );
    }

    // ==========================================
    // Update contract
    // ==========================================

    const previousStatus = contract.status;

    Object.assign(contract, body);

    await contract.save();

    // Synchronize existing unpaid payment records with the updated schedule.
    if (Array.isArray(body.paymentSchedule)) {
      for (const installment of body.paymentSchedule) {
        await Payment.updateOne(
          {
            contract: contract._id,
            installmentNumber: Number(installment.installmentNumber),
            paymentStatus: { $in: ["pending", "overdue"] },
            paidAmount: 0,
          },
          {
            $set: {
              dueDate: new Date(installment.dueDate),
              expectedAmount: Number(installment.amount),
            },
          },
        );
      }
    }

    await createAuditLog({
      action: previousStatus !== contract.status ? "status_changed" : "updated",
      module: "contracts",
      description: `Contract ${contract.contractNumber} was updated.`,
      user: session?.user?.id || null,
      targetId: contract._id,
      targetModel: "Contract",
      metadata: {
        targetName: contract.contractNumber,
        previousStatus,
        newStatus: contract.status,
      },
      request,
    });

    // Notify the client about contract cancellation or updates.
    if (contract.client) {
      try {
        if (contract.status === "cancelled" && previousStatus !== "cancelled") {
          await createNotification({
            recipient: contract.client,
            type: "contract_updated",
            title: "Contract Cancelled",
            message: `Your contract (${contract.contractNumber}) has been cancelled. Please contact the manager if you need further information.`,
            link: "/client/contracts",
            metadata: {
              contractId: contract._id,
              contractNumber: contract.contractNumber,
              propertyId: contract.property,
              status: "cancelled",
            },
            sendEmailNotification: true,
          });
        } else if (
          contract.status !== "cancelled" &&
          previousStatus !== "cancelled"
        ) {
          await createNotification({
            recipient: contract.client,
            type: "contract_updated",
            title: "Contract Updated",
            message: `Your contract (${contract.contractNumber}) has been updated. Please review the latest details.`,
            link: "/client/contracts",
            metadata: {
              contractId: contract._id,
              contractNumber: contract.contractNumber,
              propertyId: contract.property,
              status: contract.status,
            },
            sendEmailNotification: true,
          });
        }
      } catch (notificationError) {
        console.error("Contract notification error:", notificationError);
      }
    }

    // ==========================================
    // Update property according to contract status
    // ==========================================

    const property = await Property.findById(contract.property);

    if (property) {
      if (contract.status === "pending_signature") {
        property.status = "reserved";
      }

      if (contract.status === "signed" || contract.status === "completed") {
        property.status = "sold";
      }

      if (contract.status === "cancelled") {
        property.status = "available";
      }

      await property.save();
    }

    return NextResponse.json({
      success: true,
      data: contract,
    });
  } catch (error) {
    console.error(error);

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
  try {
    await connectDB();
    const session = await getServerSession(authOptions);

    const { id } = await params;

    const contract = await Contract.findById(id);

    if (!contract) {
      return NextResponse.json(
        {
          success: false,
          message: "Contract not found",
        },
        {
          status: 404,
        },
      );
    }

    await Contract.findByIdAndDelete(id);

    await createAuditLog({
      action: "deleted",
      module: "contracts",
      description: `Contract ${contract.contractNumber} was deleted.`,
      user: session?.user?.id || null,
      targetId: contract._id,
      targetModel: "Contract",
      metadata: {
        targetName: contract.contractNumber,
        status: contract.status,
      },
      request,
    });

    await Property.findByIdAndUpdate(contract.property, {
      status: "available",
    });
    return NextResponse.json({
      success: true,
      message: "Contract deleted successfully and property is available again.",
    });
  } catch (error) {
    console.error(error);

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
