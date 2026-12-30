import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import mongoose from "mongoose";

import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";

import ContractRequest from "@/models/ContractRequest";
import Lead from "@/models/Lead";
import Property from "@/models/Property";
import { createNotification } from "@/utils/createNotification";

export async function POST(request) {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Please log in to request a contract." },
        { status: 401 },
      );
    }

    if (session.user.role !== "client") {
      return NextResponse.json(
        { success: false, message: "Only clients can request contracts." },
        { status: 403 },
      );
    }

    const body = await request.json();
    const {
      propertyId,
      downPayment,
      installmentMonths,
      paymentFrequency,
      terms,
    } = body;

    if (!mongoose.Types.ObjectId.isValid(propertyId || "")) {
      return NextResponse.json(
        { success: false, message: "A valid property is required." },
        { status: 400 },
      );
    }

    await connectDB();

    // 1. Find the property and its assigned agent.
    const property = await Property.findById(propertyId);

    if (!property) {
      return NextResponse.json(
        { success: false, message: "Property not found." },
        { status: 404 },
      );
    }

    if (property.status !== "available") {
      return NextResponse.json(
        {
          success: false,
          message:
            "This property is no longer available for contract requests.",
        },
        { status: 400 },
      );
    }

    if (!property.assignedAgent) {
      return NextResponse.json(
        {
          success: false,
          message: "This property does not have an assigned agent yet.",
        },
        { status: 400 },
      );
    }

    // 2. Find the client's lead connected to this property.
    let lead = await Lead.findOne({
      client: session.user.id,
      interestedProperty: property._id,
    });

    // Support clients whose lead exists but has not yet been linked
    // to this particular property.
    if (!lead) {
      lead = await Lead.findOne({ client: session.user.id });
    }

    if (!lead) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Your client profile is not connected to a lead. Please contact the agent.",
        },
        { status: 404 },
      );
    }

    // 3. Prevent duplicate active requests for this client/property.
    const existingRequest = await ContractRequest.findOne({
      lead: lead._id,
      property: property._id,
      status: { $in: ["pending", "approved"] },
      workflowStatus: {
        $in: ["awaiting_agent_review", "pending_manager_review", "approved"],
      },
    });

    if (existingRequest) {
      return NextResponse.json(
        {
          success: false,
          message:
            "You already have an active contract request for this property.",
        },
        { status: 409 },
      );
    }

    // 4. Validate property price and payment configuration.
    const propertyPrice = Number(property.price);
    const currency = property.currency || "ETB";
    const paymentType = property.paymentType;

    if (!Number.isFinite(propertyPrice) || propertyPrice <= 0) {
      return NextResponse.json(
        { success: false, message: "The property price is invalid." },
        { status: 400 },
      );
    }

    let finalDownPayment = propertyPrice;
    let finalInstallmentMonths = 0;
    let finalPaymentFrequency = "one_time";

    if (paymentType === "installment") {
      finalDownPayment = Number(downPayment);
      finalInstallmentMonths = Number(installmentMonths);
      finalPaymentFrequency = paymentFrequency;

      if (
        !Number.isFinite(finalDownPayment) ||
        finalDownPayment < 0 ||
        finalDownPayment >= propertyPrice
      ) {
        return NextResponse.json(
          { success: false, message: "Enter a valid down payment." },
          { status: 400 },
        );
      }

      if (
        !Number.isInteger(finalInstallmentMonths) ||
        finalInstallmentMonths <= 0
      ) {
        return NextResponse.json(
          {
            success: false,
            message: "Enter a valid installment duration.",
          },
          { status: 400 },
        );
      }

      if (!["monthly", "quarterly", "yearly"].includes(finalPaymentFrequency)) {
        return NextResponse.json(
          { success: false, message: "Invalid payment frequency." },
          { status: 400 },
        );
      }
    } else if (paymentType !== "full_payment") {
      return NextResponse.json(
        {
          success: false,
          message: "The property's payment configuration is invalid.",
        },
        { status: 400 },
      );
    }

    // 5. Record the lead's previous status before changing it.
    const previousStatus = lead.status;

    if (lead.interestedProperty?.toString() !== property._id.toString()) {
      lead.interestedProperty = property._id;
    }

    if (previousStatus !== "negotiation") {
      lead.status = "negotiation";

      lead.activities.push({
        type: "status_change",
        message:
          `Lead status changed from ${previousStatus} to negotiation ` +
          "because the client requested a contract.",
        oldValue: previousStatus,
        newValue: "negotiation",
        createdAt: new Date(),
      });
    }

    lead.activities.push({
      type: "property_interest",
      message: `Client requested a contract for ${property.title}.`,
      createdAt: new Date(),
    });

    await lead.save();

    // 6. Create the request for agent review.
    const contractRequest = await ContractRequest.create({
      agent: property.assignedAgent,
      lead: lead._id,
      property: property._id,
      propertyPrice,
      currency,
      paymentType,
      downPayment: finalDownPayment,
      installmentMonths: finalInstallmentMonths,
      paymentFrequency: finalPaymentFrequency,
      terms: typeof terms === "string" ? terms.trim() : "",
      status: "pending",
      workflowStatus: "awaiting_agent_review",
    });
    // Reserve the property while the contract request is active.
    property.status = "reserved";
    await property.save();

    // 7. Notify the assigned agent.
    try {
      await createNotification({
        recipient: property.assignedAgent,
        type: "contract_request",
        title: "New Client Contract Request",
        message:
          `A client has requested a contract for ${property.title}. ` +
          "Please review the request and forward it to the manager.",
        link: "/agent/contract-requests",
        metadata: {
          requestId: contractRequest._id.toString(),
          leadId: lead._id.toString(),
          propertyId: property._id.toString(),
          clientId: session.user.id,
        },
      });
    } catch (notificationError) {
      console.error(
        "Agent contract request notification failed:",
        notificationError,
      );
    }

    return NextResponse.json(
      {
        success: true,
        message:
          "Your contract request has been submitted. Your assigned agent will review it.",
        data: {
          _id: contractRequest._id,
          status: contractRequest.status,
          workflowStatus: contractRequest.workflowStatus,
        },
      },
      { status: 201 },
    );
  } catch (error) {
    console.error("Client contract request error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to submit your contract request.",
      },
      { status: 500 },
    );
  }
}
