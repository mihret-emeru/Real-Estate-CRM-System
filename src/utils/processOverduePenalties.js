import connectDB from "@/lib/mongodb";
import Payment from "@/models/Payment";
import { createAuditLog } from "@/lib/auditLog";
import "@/models/Contract";

export async function processOverduePenalties({ now = new Date() } = {}) {
  await connectDB();

  // Calculate the calendar date 30 days before today (UTC).
  const cutoffDate = new Date(now);
  cutoffDate.setUTCHours(0, 0, 0, 0);
  cutoffDate.setUTCDate(cutoffDate.getUTCDate() - 30);

  const candidates = await Payment.find({
    dueDate: { $lte: cutoffDate },
    penaltyStatus: { $in: ["not_applied", null] },
    paymentStatus: { $in: ["pending", "overdue", "rejected"] },
    $expr: {
      $lt: [{ $ifNull: ["$paidAmount", 0] }, "$expectedAmount"],
    },
  }).populate("contract", "contractNumber status currency");

  const results = {
    totalCandidates: candidates.length,
    processed: 0,
    skipped: 0,
    failed: 0,
  };

  for (const payment of candidates) {
    try {
      // Only apply penalties to signed contracts.
      if (!payment.contract || payment.contract.status !== "signed") {
        results.skipped++;
        continue;
      }

      const expected = Number(payment.expectedAmount || 0);
      const paid = Number(payment.paidAmount || 0);
      const unpaid = Math.max(expected - paid, 0);

      if (unpaid <= 0) {
        results.skipped++;
        continue;
      }

      // One-time 10% penalty on the remaining unpaid amount.
      const penalty = Number((unpaid * 0.1).toFixed(2));

      if (penalty <= 0) {
        results.skipped++;
        continue;
      }

      // Atomic update prevents duplicate penalties.
      const updatedPayment = await Payment.findOneAndUpdate(
        {
          _id: payment._id,
          expectedAmount: payment.expectedAmount,
          paidAmount: payment.paidAmount,
          dueDate: { $lte: cutoffDate },
          penaltyStatus: { $in: ["not_applied", null] },
          paymentStatus: { $in: ["pending", "overdue", "rejected"] },
        },
        {
          $set: {
            penaltyAmount: penalty,
            penaltyBaseAmount: unpaid,
            penaltyRate: 10,
            penaltyStatus: "applied",
            penaltyAppliedAt: now,
          },
        },
        { new: true },
      );

      // Another process may have updated this payment.
      if (!updatedPayment) {
        results.skipped++;
        continue;
      }

      await createAuditLog({
        action: "penalty_applied",
        module: "payments",
        description: `A 10% overdue penalty was applied to payment ${updatedPayment._id}.`,
        targetId: updatedPayment._id,
        targetModel: "Payment",
        metadata: {
          contractNumber: payment.contract.contractNumber,
          expectedAmount: expected,
          paidAmount: paid,
          penaltyBaseAmount: unpaid,
          penaltyAmount: penalty,
          penaltyRate: 10,
          currency: payment.contract.currency || "ETB",
        },
      });

      results.processed++;
    } catch (error) {
      console.error(
        `Penalty processing failed for payment ${payment._id}:`,
        error,
      );
      results.failed++;
    }
  }

  return results;
}
