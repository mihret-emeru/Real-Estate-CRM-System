import mongoose from "mongoose";

const leadSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: true,
      trim: true,
    },

    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    phone: {
      type: String,
      required: true,
      trim: true,
    },

    client: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    // Client registration invitation tracking
    registrationInviteTokenHash: {
      type: String,
      default: null,
      select: false,
    },

    registrationInviteExpiresAt: {
      type: Date,
      default: null,
    },

    registrationInviteSentAt: {
      type: Date,
      default: null,
    },

    registrationInviteStatus: {
      type: String,
      enum: ["not_sent", "sent", "failed"],
      default: "not_sent",
    },
    interestedProperty: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      default: null,
    },

    source: {
      type: String,
      enum: [
        "website",
        "facebook",
        "client_registration",
        "qr_code",
        "phone_call",
        "office_visit",
        "referral",
      ],
      required: true,
    },

    leadScore: {
      type: Number,
      default: 10,
    },

    status: {
      type: String,
      enum: ["new", "contacted", "qualified", "negotiation", "won", "lost"],
      default: "new",
    },

    notes: {
      type: String,
      default: "",
    },

    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
    },
    activities: [
      new mongoose.Schema(
        {
          type: {
            type: String,
            enum: [
              "created",
              "status_change",
              "property_interest",
              "request_showing",
              "favorite_property",
              "note",
              "call",
              "meeting",
              "email",
              "client_registered",
            ],
            required: true,
          },

          message: {
            type: String,
            required: true,
          },

          oldValue: {
            type: String,
          },

          newValue: {
            type: String,
          },
          createdAt: {
            type: Date,
            default: Date.now,
          },
        },
        { _id: false },
      ),
    ],
  },
  {
    timestamps: true,
  },
);

export default mongoose.models.Lead || mongoose.model("Lead", leadSchema);
