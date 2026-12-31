import connectDB from "@/lib/mongodb";
import Payment from "@/models/Payment";
import Contract from "@/models/Contract";
import { createNotification } from "@/utils/createNotification";
import { createAuditLog } from "@/lib/auditLog";

export async function processDefaultWarnings({
  now = new Date(),
  contractId = null,
} = {}) {
  await connectDB();

  const cutoffDate = new Date(now);
  cutoffDate.setUTCHours(0, 0, 0, 0);
  cutoffDate.setUTCDate(cutoffDate.getUTCDate() - 75);

  const payments = await Payment.find({
    ...(contractId ? { contract: contractId } : {}),
    dueDate: { $lte: cutoffDate },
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
    select: "contractNumber status client currency",
  });

  // Group qualifying payments by contract.
  // The oldest unpaid installment determines the overdue period.
  const eligibleContracts = new Map();

  for (const payment of payments) {
    const contract = payment.contract;

    if (!contract || contract.status !== "signed" || !contract.client) {
      continue;
    }

    const existing = eligibleContracts.get(String(contract._id));

    if (!existing || new Date(payment.dueDate) < new Date(existing.dueDate)) {
      eligibleContracts.set(String(contract._id), {
        contract,
        dueDate: payment.dueDate,
      });
    }
  }

  const results = {
    totalCandidates: eligibleContracts.size,
    warningsSent: 0,
    skipped: 0,
    failed: 0,
  };

  for (const { contract, dueDate } of eligibleContracts.values()) {
    try {
      // Atomic marker prevents duplicate warnings from repeated cron runs.
      const updatedContract = await Contract.findOneAndUpdate(
        {
          _id: contract._id,
          status: "signed",
          defaultWarningSentAt: null,
        },
        {
          $set: {
            defaultWarningSentAt: now,
          },
        },
        { new: true },
      );

      if (!updatedContract) {
        results.skipped++;
        continue;
      }

      const cancellationDate = new Date(now);
      cancellationDate.setDate(cancellationDate.getDate() + 15);

      await createNotification({
        recipient: contract.client,
        type: "system",
        title: "Final Contract Default Warning",
        message: `Your contract ${contract.contractNumber} has an installment that is at least 75 days overdue. Please settle the outstanding payment within 15 days. If payment is not received, your contract may be automatically cancelled on ${cancellationDate.toLocaleDateString()}.`,
        link: "/client/contracts",
        metadata: {
          contractNumber: contract.contractNumber,
          oldestUnpaidDueDate: dueDate,
          warningDate: now,
          cancellationDate,
        },
        sendEmailNotification: true,
      });

      await createAuditLog({
        action: "contract_default_warning_sent",
        module: "contracts",
        description: `Final default warning issued for contract ${contract.contractNumber}.`,
        targetId: contract._id,
        targetModel: "Contract",
        metadata: {
          contractNumber: contract.contractNumber,
          oldestUnpaidDueDate: dueDate,
          warningDate: now,
          cancellationDate,
        },
      });

      results.warningsSent++;
    } catch (error) {
      console.error(
        `Default warning failed for contract ${contract.contractNumber}:`,
        error,
      );
      results.failed++;
    }
  }

  return results;
}
