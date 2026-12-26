import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";

import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";

import Property from "@/models/Property";
import Favorite from "@/models/Favorite";
import Lead from "@/models/Lead";

export async function GET() {
  try {
    await connectDB();

    const session = await getServerSession(authOptions);

    if (!session?.user?.id) {
      return NextResponse.json(
        { success: false, message: "Unauthorized." },
        { status: 401 },
      );
    }

    if (session.user.role !== "agent") {
      return NextResponse.json(
        {
          success: false,
          message: "Only agents can access assigned properties.",
        },
        { status: 403 },
      );
    }

    // Only retrieve properties assigned to the logged-in agent.
    const properties = await Property.find({
      assignedAgent: session.user.id,
    })
      .sort({ createdAt: -1 })
      .lean();

    const propertyIds = properties.map((property) => property._id);

    // Retrieve leads and actual Favorite records for those properties.
    const [leads, favorites] = await Promise.all([
      Lead.find({
        interestedProperty: { $in: propertyIds },
      })
        .sort({ createdAt: -1 })
        .lean(),

      Favorite.find({
        property: { $in: propertyIds },
      })
        .populate("client", "name email phone")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    const propertiesWithInterest = properties.map((property) => {
      const propertyId = String(property._id);

      const propertyLeads = leads.filter(
        (lead) => String(lead.interestedProperty) === propertyId,
      );

      const propertyFavorites = favorites.filter(
        (favorite) => String(favorite.property) === propertyId,
      );

      return {
        ...property,

        saveCount: propertyFavorites.length,

        interestDetails: {
          leads: propertyLeads.map((lead) => ({
            _id: lead._id,
            name: lead.fullName,
            email: lead.email,
            phone: lead.phone,
            status: lead.status,
            source: lead.source,
            leadScore: lead.leadScore,
            createdAt: lead.createdAt,
            notes: lead.notes,
          })),

          savedBy: propertyFavorites.map((favorite) => ({
            _id: favorite._id,
            name: favorite.client?.name || "Client",
            email: favorite.client?.email || "",
            phone: favorite.client?.phone || "",
            savedAt: favorite.createdAt,
          })),
        },
      };
    });

    return NextResponse.json({
      success: true,
      data: propertiesWithInterest,
    });
  } catch (error) {
    console.error("Agent assigned properties API error:", error);

    return NextResponse.json(
      {
        success: false,
        message: error.message || "Failed to load assigned properties.",
      },
      { status: 500 },
    );
  }
}
