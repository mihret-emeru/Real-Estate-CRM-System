import { NextResponse } from "next/server";
import mongoose from "mongoose";

import connectDB from "@/lib/mongodb";
import Property from "@/models/Property";

export async function GET(request, { params }) {
  try {
    await connectDB();

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid property ID." },
        { status: 400 },
      );
    }

    const property = await Property.findById(id)
      .select(
        "title description propertyType status price currency paymentType location bedrooms bathrooms floorNumber totalFloors area parkingSpace images virtualTour createdAt",
      )
      .lean();

    if (!property) {
      return NextResponse.json(
        { success: false, message: "Property not found." },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,
      data: property,
    });
  } catch (error) {
    console.error("Public property API error:", error);

    return NextResponse.json(
      { success: false, message: "Failed to load property." },
      { status: 500 },
    );
  }
}
