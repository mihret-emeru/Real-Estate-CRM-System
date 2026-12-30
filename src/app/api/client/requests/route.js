import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";

import Lead from "@/models/Lead";
import ContractRequest from "@/models/ContractRequest";
import ViewingRequest from "@/models/ViewingRequest";

export async function GET() {
  try {
    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 },
      );
    }

    if (session.user.role !== "client") {
      return NextResponse.json(
        { success: false, message: "Only clients can access their requests." },
        { status: 403 },
      );
    }

    await connectDB();

    // Find leads belonging to the logged-in client.
    const leads = await Lead.find({
      client: session.user.id,
    }).select("_id");

    const leadIds = leads.map((lead) => lead._id);

    // Fetch contract requests associated with the client's leads.
    const contractRequests = leadIds.length
      ? await ContractRequest.find({
          lead: { $in: leadIds },
        })
          .populate("agent", "name email phone")
          .populate("lead", "fullName email status")
          .populate(
            "property",
            "title images price currency propertyType status",
          )
          .populate("reviewedBy", "name")
          .populate("contract", "contractNumber status")
          .sort({ createdAt: -1 })
          .lean()
      : [];

    // Fetch all viewing requests belonging to the client.
    const viewingRequests = await ViewingRequest.find({
      client: session.user.id,
    })
      .populate("agent", "name email phone")
      .populate("property", "title images price currency propertyType status")
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({
      success: true,
      data: {
        contractRequests,
        viewingRequests,
      },
    });
  } catch (error) {
    console.error("Client requests API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: "Failed to load your requests.",
      },
      { status: 500 },
    );
  }
}
