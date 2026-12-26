import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import connectDB from "@/lib/mongodb";
import Contract from "@/models/Contract";
import Property from "@/models/Property";
import Payment from "@/models/Payment";
import generateContractNumber from "@/utils/generateContractNumber";
import { createNotification } from "@/utils/createNotification";
import { getUsdToEtbRate } from "@/lib/exchangeRate";
import { createAuditLog } from "@/lib/auditLog";

import Lead from "@/models/Lead";

export async function POST(request) {
  try {
    await connectDB();
    const session = await getServerSession(authOptions);

    const body = await request.json();

    if (!body.property) {
      return NextResponse.json(
        {
          success: false,
          message: "Property is required.",
        },
        { status: 400 },
      );
    }

    // ==========================================
    // Check property availability
    // ==========================================

    const property = await Property.findById(body.property);

    if (!property) {
      return NextResponse.json(
        {
          success: false,
          message: "Property not found.",
        },
        { status: 404 },
      );
    }

    if (property.status !== "available") {
      return NextResponse.json(
        {
          success: false,
          message:
            property.status === "reserved"
              ? "This property is already reserved."
              : "This property has already been sold.",
        },
        { status: 409 },
      );
    }

    // ==========================================
    // Get Property Currency and Exchange Rate
    // ==========================================

    const contractCurrency = String(property.currency || "ETB").toUpperCase();

    if (!["ETB", "USD"].includes(contractCurrency)) {
      return NextResponse.json(
        {
          success: false,
          message: "The property's currency is not supported.",
        },
        { status: 400 },
      );
    }

    let exchangeRateToETB = 1;
    let exchangeRateDate = null;

    if (contractCurrency === "USD") {
      try {
        const exchangeRate = await getUsdToEtbRate();

        exchangeRateToETB = exchangeRate.rate;
        exchangeRateDate = exchangeRate.rateDate;
      } catch (error) {
        return NextResponse.json(
          {
            success: false,
            message:
              "Cannot create a USD contract because the USD-to-ETB exchange rate is unavailable. Please try again later.",
          },
          { status: 503 },
        );
      }
    }

    // ==========================================
    // Generate contract number
    // ==========================================

    const contractNumber = await generateContractNumber();

    let contractData = {
      ...body,
      contractNumber,
      currency: contractCurrency,
      exchangeRateToETB,
      exchangeRateDate,
      status: body.contractType === "uploaded" ? "signed" : "pending_signature",
    };

    // ==========================================
    // Generated Contract
    // ==========================================

    if (body.contractType === "generated") {
      contractData.remainingBalance =
        Number(body.salePrice) - Number(body.downPayment || 0);
    }

    // ==========================================
    // Uploaded Contract
    // ==========================================

    if (body.contractType === "uploaded") {
      contractData.salePrice = Number(body.salePrice || 0);

      contractData.downPayment = Number(body.downPayment || 0);

      contractData.remainingBalance = Number(body.remainingBalance || 0);

      contractData.installmentMonths = Number(body.installmentMonths || 0);

      contractData.installmentAmount = Number(body.installmentAmount || 0);

      contractData.paymentFrequency = body.paymentFrequency || "monthly";

      contractData.paymentSchedule = Array.isArray(body.paymentSchedule)
        ? body.paymentSchedule
        : [];
    }

    // ==========================================
    // Create Contract
    // ==========================================

    const contract = await Contract.create(contractData);

    await createAuditLog({
      action: "created",
      module: "contracts",
      description: `Contract ${contract.contractNumber} was created for ${property.title}.`,
      user: session?.user?.id || null,
      targetId: contract._id,
      targetModel: "Contract",
      metadata: {
        targetName: contract.contractNumber,
        propertyName: property.title,
        currency: contract.currency,
        salePrice: contract.salePrice,
        status: contract.status,
      },
      request,
    });

    // Notify the client when a contract is created.
    if (contract.client) {
      try {
        await createNotification({
          recipient: contract.client,
          type: "contract_created",
          title: "New Contract Created",
          message: `A contract (${contract.contractNumber}) has been created for ${property.title}. Please review your contract.`,
          link: `/client/contracts`,
          metadata: {
            contractId: contract._id,
            contractNumber: contract.contractNumber,
            propertyId: property._id,
            propertyTitle: property.title,
          },
          sendEmailNotification: true,
        });
      } catch (notificationError) {
        console.error(
          "Contract creation notification error:",
          notificationError,
        );
      }
    }

    // ==========================================
    // Update Property Status
    // ==========================================

    if (contract.status === "pending_signature") {
      property.status = "reserved";
    }

    if (contract.status === "signed" || contract.status === "completed") {
      property.status = "sold";
    }

    await property.save();

    // Update lead score and status when the property is sold
    if (property.status === "sold" && contract.client) {
      const lead = await Lead.findOne({
        client: contract.client,
      });

      if (lead) {
        const oldStatus = lead.status;

        lead.leadScore = 100;
        lead.status = "won";

        lead.activities.push({
          type: "status_change",
          message: `Lead marked as won because the client purchased ${property.title}.`,
          oldValue: oldStatus,
          newValue: "won",
          createdAt: new Date(),
        });

        await lead.save();
      }
    }

    // ==========================================
    // Create Payment Records Automatically
    // ==========================================

    if (contract.paymentSchedule && contract.paymentSchedule.length > 0) {
      const payments = contract.paymentSchedule.map((item) => ({
        contract: contract._id,

        client: contract.client || null,

        lead: contract.lead || null,

        property: contract.property,

        installmentNumber: item.installmentNumber,

        dueDate: item.dueDate,

        expectedAmount: item.amount,
      }));

      await Payment.insertMany(payments);
    }

    return NextResponse.json(
      {
        success: true,
        data: contract,
      },
      {
        status: 201,
      },
    );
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

    let query = {};

    /*
     * ==========================================
     * CLIENT
     * ==========================================
     *
     * A client can only see contracts belonging
     * to that client.
     */
    if (session.user.role === "client") {
      query = {
        client: session.user.id,
      };
    } else if (
      /*
       * ==========================================
       * MANAGER / ADMIN
       * ==========================================
       *
       * Managers and admins can see all contracts.
       */
      session.user.role === "manager" ||
      session.user.role === "admin"
    ) {
      query = {};
    } else {
      /*
       * ==========================================
       * OTHER ROLES
       * ==========================================
       */
      return NextResponse.json(
        {
          success: false,
          message: "You are not authorized to access contracts.",
        },
        { status: 403 },
      );
    }

    const contracts = await Contract.find(query)
      .populate("client", "name email phone")
      .populate("lead", "fullName email phone status")
      .populate("property", "title price")
      .populate("manager", "name email")
      .sort({ createdAt: -1 });

    return NextResponse.json(
      {
        success: true,
        data: contracts,
      },
      {
        status: 200,
      },
    );
  } catch (error) {
    console.error("Contracts GET error:", error);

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
