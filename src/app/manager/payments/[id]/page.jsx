"use client";

import { useEffect, useState } from "react";
import PaymentActions from "@/components/payments/PaymentActions";
import paymentStatusLabel from "@/utils/paymentStatusLabel";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import BackLink from "@/components/common/BackLink";
import PaymentAuthorizationPanel from "@/components/payments/PaymentAuthorizationPanel";
import Toast from "@/components/common/Toast";
import "@/styles/payment-details.css";

export default function PaymentDetailsPage({ params }) {
  const [payment, setPayment] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    async function loadPayment() {
      try {
        const { id } = await params;

        const response = await fetch(`/api/payments/${id}`);

        const result = await response.json();

        if (result.success) {
          setPayment(result.data);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }

    loadPayment();
  }, [params]);

  if (loading) {
    return <LoadingSpinner message="Loading payment..." />;
  }

  if (!payment) {
    return <LoadingSpinner message="Payment not found." />;
  }

  async function updatePayment(status) {
    try {
      const response = await fetch(`/api/payments/${payment._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status,
          paidAmount: payment.expectedAmount,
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

      setPayment(result.data);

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
  return (
    <div className="payment-details-page">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
      <BackLink href="/manager/payments" label="Back to Payments" />
      <h1>Payment Details</h1>

      <div className="payment-details-card">
        <h2>Client Information</h2>

        <p>
          <strong>Name:</strong> {payment.client?.name}
        </p>

        <p>
          <strong>Email:</strong> {payment.client?.email}
        </p>
      </div>

      <div className="payment-details-card">
        <h2>Contract Information</h2>

        <p>
          <strong>Contract:</strong> {payment.contract?.contractNumber}
        </p>

        <p>
          <strong>Property:</strong> {payment.property?.title}
        </p>
      </div>

      <div className="payment-details-card">
        <h2>Installment Information</h2>

        <p>
          <strong>Installment:</strong> #{payment.installmentNumber}
        </p>

        <p>
          <strong>Due Date:</strong>{" "}
          {new Date(payment.dueDate).toLocaleDateString()}
        </p>

        <p>
          <strong>Expected Amount:</strong>{" "}
          {Number(payment.expectedAmount).toLocaleString()} ETB
        </p>

        <p>
          <strong>Paid Amount:</strong>{" "}
          {Number(payment.paidAmount).toLocaleString()} ETB
        </p>

        <p>
          <strong>Status:</strong> {paymentStatusLabel(payment.paymentStatus)}
        </p>

        {payment.verifiedAt && (
          <div className="verification-info">
            <p>
              <strong>Verified At:</strong>{" "}
              {new Date(payment.verifiedAt).toLocaleString()}
            </p>
          </div>
        )}

        {payment.verificationNotes && (
          <div className="verification-notes">
            <h3>Verification Notes</h3>

            <p>{payment.verificationNotes}</p>
          </div>
        )}

        {payment.receipt?.fileUrl && (
          <div className="receipt-section">
            <h2>Payment Receipt</h2>

            <p>{payment.receipt.fileName}</p>

            <a
              href={`/api/client/payments/${payment._id}/receipt/view`}
              target="_blank"
              rel="noopener noreferrer"
            >
              View Receipt
            </a>
          </div>
        )}
      </div>

      <PaymentAuthorizationPanel
        payment={payment}
        role="manager"
        onUpdate={setPayment}
      />

      <PaymentActions payment={payment} onUpdate={setPayment} />
    </div>
  );
}
