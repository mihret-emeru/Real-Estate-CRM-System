"use client";

import { useState } from "react";
import PaymentApprovalModal from "./PaymentApprovalModal";
import ConfirmationModal from "@/components/common/ConfirmationModal";
import Toast from "@/components/common/Toast";
import "@/styles/payment-actions.css";

export default function PaymentActions({ payment, onUpdate }) {
  const [showModal, setShowModal] = useState(false);
  const [verificationNotes, setVerificationNotes] = useState("");
  const [action, setAction] = useState("");
  const [toast, setToast] = useState(null);

  function openApprove() {
    setAction("approve");
    setShowModal(true);
  }

  function openReject() {
    setAction("reject");
    setShowModal(true);
  }
  async function updatePayment(status, notes) {
    try {
      const response = await fetch(`/api/payments/${payment._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status,
          paidAmount: payment.expectedAmount,
          verificationNotes: notes,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        setToast({
          type: "error",
          message: result.message || "Payment update failed.",
        });
        return;
      }

      onUpdate(result.data);

      setToast({
        type: "success",
        message: `Payment ${status} successfully.`,
      });
    } catch (error) {
      console.error(error);

      setToast({
        type: "error",
        message: "Unable to update payment. Please try again.",
      });
    }
  }

  const canVerifyPayment =
    (payment.paymentStatus === "pending_verification" &&
      payment.paymentMethod === "receipt" &&
      Boolean(payment.receipt?.fileUrl)) ||
    payment.paymentStatus === "review_required";

  return (
    <>
      <div className="payment-actions">
        {toast && (
          <Toast
            message={toast.message}
            type={toast.type}
            onClose={() => setToast(null)}
          />
        )}
        {canVerifyPayment && (
          <>
            <button className="payment-approve-btn" onClick={openApprove}>
              Approve Receipt
            </button>

            <button className="payment-reject-btn" onClick={openReject}>
              Reject Receipt
            </button>
          </>
        )}
      </div>

      {showModal && (
        <ConfirmationModal
          title={action === "approve" ? "Approve Payment" : "Reject Payment"}
          message={`Client: ${payment.client?.name}`}
          confirmText={action === "approve" ? "Approve" : "Reject"}
          confirmClass={action === "approve" ? "approve-btn" : "reject-btn"}
          onCancel={() => {
            setShowModal(false);
            setVerificationNotes("");
          }}
          onConfirm={() => {
            if (action === "reject" && verificationNotes.trim() === "") {
              setToast({
                type: "error",
                message:
                  "Verification notes are required when rejecting a payment.",
              });

              return;
            }

            updatePayment(
              action === "approve" ? "paid" : "rejected",
              verificationNotes,
            );

            setVerificationNotes("");

            setShowModal(false);
          }}
        >
          <p>
            <strong>Expected:</strong>{" "}
            {Number(payment.expectedAmount).toLocaleString()} ETB
          </p>

          <p>
            <strong>Paid:</strong>{" "}
            {Number(payment.paidAmount || 0).toLocaleString()} ETB
          </p>

          <label>Verification Notes</label>

          <textarea
            rows={4}
            value={verificationNotes}
            onChange={(e) => setVerificationNotes(e.target.value)}
          />
        </ConfirmationModal>
      )}
    </>
  );
}
