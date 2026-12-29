import connectDB from "@/lib/mongodb";
import User from "@/models/User";
import bcrypt from "bcryptjs";
import Lead from "@/models/Lead";
import { LEAD_SCORE } from "@/utils/leadScore";
import { isValidPhoneNumber } from "libphonenumber-js";
import mongoose from "mongoose";
import Property from "@/models/Property";

export async function POST(request) {
  try {
    // Connect to database
    await connectDB();

    // Get request data
    const body = await request.json();

    const {
      name,
      email,
      phone,
      password,
      city,
      preferredPropertyType,
      minBudget,
      maxBudget,
      currency,
      propertyId,
      conversion,
    } = body;

    // Check required fields
    if (!name || !email || !password) {
      return Response.json(
        {
          success: false,
          message: "Name, email and password are required",
        },
        {
          status: 400,
        },
      );
    }

    // Normalize email after validating required fields
    const normalizedEmail = email.trim().toLowerCase();

    // Validate password strength
    const passwordRegex =
      /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

    if (!passwordRegex.test(password)) {
      return Response.json(
        {
          success: false,
          message:
            "Password must contain at least 8 characters, including uppercase, lowercase, a number, and a special character.",
        },
        {
          status: 400,
        },
      );
    }

    // Validate international phone number
    if (phone) {
      if (
        typeof phone !== "string" ||
        !phone.startsWith("+") ||
        !isValidPhoneNumber(phone)
      ) {
        return Response.json(
          {
            success: false,
            message: "Please provide a valid international phone number.",
          },
          {
            status: 400,
          },
        );
      }
    }

    // Check if user already exists
    const existingUser = await User.findOne({
      email: normalizedEmail,
    });

    if (existingUser) {
      return Response.json(
        {
          success: false,
          message: "Email already exists",
        },
        {
          status: 400,
        },
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    let qrProperty = null;

    if (conversion === "qr_code") {
      if (!propertyId || !mongoose.Types.ObjectId.isValid(propertyId)) {
        return Response.json(
          {
            success: false,
            message: "Invalid QR property reference.",
          },
          { status: 400 },
        );
      }

      qrProperty = await Property.findById(propertyId).select(
        "_id title assignedAgent status",
      );

      if (!qrProperty) {
        return Response.json(
          {
            success: false,
            message: "The property associated with this QR code was not found.",
          },
          { status: 404 },
        );
      }
    }

    // Create new client
    const user = await User.create({
      name,
      email: normalizedEmail,
      phone,

      password: hashedPassword,

      role: "client",

      city,
      preferredPropertyType,
      minBudget,
      maxBudget,
      currency,
    });

    // Create automatic lead and preserve QR property attribution.
    // Find an existing lead created by a manager or agent.
    const existingLead = await Lead.findOne({
      email: normalizedEmail,
      client: null,
    }).sort({ createdAt: 1 });

    try {
      if (existingLead) {
        // Link the newly registered client to the original lead.
        existingLead.client = user._id;

        // Record the registration in the existing lead's timeline.
        existingLead.activities.push({
          type: "client_registered",
          message: `${user.name} registered as a client. The client account has been linked successfully.`,
          createdAt: new Date(),
        });

        // Preserve the original source, score, status and agent attribution.
        // Only attach the QR property if the lead has no property yet.
        if (qrProperty && !existingLead.interestedProperty) {
          existingLead.interestedProperty = qrProperty._id;

          existingLead.activities.push({
            type: "property_interest",
            message: `Client showed interest in ${qrProperty.title} through QR Code.`,
            createdAt: new Date(),
          });
        }

        await existingLead.save();
      } else {
        // No existing lead: create a new registration lead.
        await Lead.create({
          fullName: user.name,
          email: normalizedEmail,
          phone: user.phone || "",
          source: conversion === "qr_code" ? "qr_code" : "client_registration",
          status: "new",
          leadScore: LEAD_SCORE.CLIENT_REGISTRATION,
          client: user._id,

          activities: [
            {
              type: "created",
              message:
                "Lead created automatically through client registration.",
              createdAt: new Date(),
            },
          ],

          ...(qrProperty && {
            interestedProperty: qrProperty._id,
            createdBy: qrProperty.assignedAgent || undefined,
            notes: `Client registered through the QR Code for property ${qrProperty.title}.`,
          }),
        });
      }
    } catch (leadError) {
      // Prevent an orphaned client account if lead linking/creation fails.
      await User.findByIdAndDelete(user._id);
      throw leadError;
    }

    return Response.json(
      {
        success: true,
        message: "Client account created successfully",
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
        },
      },
      {
        status: 201,
      },
    );
  } catch (error) {
    return Response.json(
      {
        success: false,
        message: "Registration failed",
        error: error.message,
      },
      {
        status: 500,
      },
    );
  }
}
