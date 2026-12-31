import connectDB from "@/lib/mongodb";
import Payment from "@/models/Payment";
import Contract from "@/models/Contract";
import Property from "@/models/Property";
import { createNotification } from "@/utils/createNotification";
import { createAuditLog } from "@/lib/auditLog";

export async function processContractCancellations({
  now = new Date(),
  contractId = null,
} = {}) {
  await connectDB();

  const overdueCutoff = new Date(now);
  overdueCutoff.setUTCHours(0, 0, 0, 0);
  overdueCutoff.setUTCDate(overdueCutoff.getUTCDate() - 90);

  const warningCutoff = new Date(now);
  warningCutoff.setDate(warningCutoff.getDate() - 15);

  const payments = await Payment.find({
    ...(contractId ? { contract: contractId } : {}),
    dueDate: { $lte: overdueCutoff },
    paymentStatus: { $in: ["pending", "overdue", "rejected"] },
    $expr: {
      $lt: [
        { $ifNull: ["$paidAmount", 0] },
        {
          $add: [
            "$expectedAmount",
            {
              $cond: [
                { $eq: ["$penaltyStatus", "applied"] },
                { $ifNull: ["$penaltyAmount", 0] },
                0,
              ],
            },
          ],
        },
      ],
    },
  }).populate({
    path: "contract",
    select: "contractNumber status client property defaultWarningSentAt",
  });

  // Group by contract. The oldest unpaid installment controls eligibility.
  const candidates = new Map();

  for (const payment of payments) {
    const contract = payment.contract;

    if (
      !contract ||
      contract.status !== "signed" ||
      !contract.defaultWarningSentAt ||
      new Date(contract.defaultWarningSentAt) > warningCutoff
    ) {
      continue;
    }

    const key = String(contract._id);
    const existing = candidates.get(key);

    if (!existing || new Date(payment.dueDate) < new Date(existing.dueDate)) {
      candidates.set(key, { contract, dueDate: payment.dueDate });
    }
  }

  const results = {
    totalCandidates: candidates.size,
    cancelled: 0,
    skipped: 0,
    failed: 0,
  };

  for (const { contract, dueDate } of candidates.values()) {
    try {
      const contractPayments = await Payment.find({
        contract: contract._id,
      });

      // Do not cancel while any payment is awaiting manager verification.
      const awaitingVerification = contractPayments.some((payment) =>
        ["pending_verification", "review_required"].includes(
          payment.paymentStatus,
        ),
      );

      if (awaitingVerification) {
        results.skipped++;
        continue;
      }

      // An active manager payment authorization temporarily protects payment access.
      const activeAuthorization = contractPayments.some((payment) => {
        const authorization = payment.paymentAuthorization || {};

        return (
          authorization.status === "approved" &&
          authorization.expiresAt &&
          new Date(authorization.expiresAt) > now
        );
      });

      if (activeAuthorization) {
        results.skipped++;
        continue;
      }

      // Recheck outstanding balances before cancellation.
      const hasOutstandingBalance = contractPayments.some((payment) => {
        const expected = Number(payment.expectedAmount || 0);
        const paid = Number(payment.paidAmount || 0);
        const penalty =
          payment.penaltyStatus === "applied"
            ? Number(payment.penaltyAmount || 0)
            : 0;

        return (
          ["pending", "overdue", "rejected"].includes(payment.paymentStatus) &&
          expected + penalty - paid > 0
        );
      });

      if (!hasOutstandingBalance) {
        results.skipped++;
        continue;
      }

      // Atomic update prevents duplicate cancellation.
      const cancelledContract = await Contract.findOneAndUpdate(
        {
          _id: contract._id,
          status: "signed",
          defaultWarningSentAt: { $lte: warningCutoff },
          autoCancelledAt: null,
        },
        {
          $set: {
            status: "cancelled",
            autoCancelledAt: now,
          },
          $push: {
            cancellationHistory: {
              cancelledAt: now,
              reason:
                "Automatic cancellation due to unpaid installments after 90 days.",
              source: "automatic_default",
            },
          },
        },
        { new: true },
      );

      if (!cancelledContract) {
        results.skipped++;
        continue;
      }

      // Restore property only when no other active contract uses it.
      const otherActiveContract = await Contract.findOne({
        _id: { $ne: contract._id },
        property: contract.property,
        status: { $in: ["signed", "pending_signature"] },
      });

      if (!otherActiveContract) {
        await Property.findOneAndUpdate(
          {
            _id: contract.property,
            status: "sold",
          },
          {
            $set: { status: "available" },
          },
        );
      }

      if (contract.client) {
        await createNotification({
          recipient: contract.client,
          type: "contract_updated",
          title: "Contract Automatically Cancelled",
          message: `Your contract ${contract.contractNumber} has been automatically cancelled because the outstanding payment was not settled within the final warning period. Please contact the manager to discuss possible reinstatement.`,
          link: "/client/contracts",
          metadata: {
            contractId: contract._id,
            contractNumber: contract.contractNumber,
            cancellationDate: now,
            reason: "90-day payment default",
          },
          sendEmailNotification: true,
        });
      }

      await createAuditLog({
        action: "contract_automatically_cancelled",
        module: "contracts",
        description: `Contract ${contract.contractNumber} was automatically cancelled after 90 days of payment default.`,
        targetId: contract._id,
        targetModel: "Contract",
        metadata: {
          contractNumber: contract.contractNumber,
          oldestUnpaidDueDate: dueDate,
          cancellationDate: now,
          reason: "90-day payment default",
        },
      });

      results.cancelled++;
    } catch (error) {
      console.error(
        `Automatic cancellation failed for ${contract.contractNumber}:`,
        error,
      );
      results.failed++;
    }
  }

  return results;
}
