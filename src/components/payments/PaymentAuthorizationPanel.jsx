"use client";

import { useState } from "react";
import { FaLock, FaCheckCircle, FaClock } from "react-icons/fa";
import "@/styles/paymentauthorizationpanel.css";

export default function PaymentAuthorizationPanel({ payment, role, onUpdate }) {
  const [reason, setReason] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");

  const authorization = payment.paymentAuthorization || {};

  const dueDate = new Date(payment.dueDate);
  dueDate.setHours(0, 0, 0, 0);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const daysOverdue = Math.max(0, Math.floor((today - dueDate) / 86400000));

  const outstanding = Math.max(
    Number(payment.expectedAmount || 0) - Number(payment.paidAmount || 0),
    0,
  );

  const restricted =
    daysOverdue >= 10 && outstanding > 0 && payment.paymentStatus !== "paid";

  const authorizationActive =
    authorization.status === "approved" &&
    authorization.expiresAt &&
    new Date(authorization.expiresAt) > new Date();

  if (
    !restricted ||
    payment.paymentStatus === "pending_verification" ||
    payment.paymentStatus === "review_required"
  ) {
    return null;
  }

  async function submitAction(action) {
    if (reason.trim().length < 10) {
      setMessage("Please provide at least 10 characters.");
      return;
    }

    try {
      setLoading(true);
      setMessage("");

      const endpoint =
        role === "client"
          ? `/api/client/payments/${payment._id}/authorization`
          : `/api/payments/${payment._id}/authorization`;

      const response = await fetch(endpoint, {
        method: role === "client" ? "POST" : "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(
          role === "client" ? { reason } : { action, reason },
        ),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Request failed.");
      }

      onUpdate?.(result.data);

      setReason("");
      setMessage(result.message);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="payment-authorization-panel">
      <div className="authorization-heading">
        <FaLock />
        <div>
          <h2>Payment Authorization</h2>
          <p>This installment is {daysOverdue} days overdue.</p>
        </div>
      </div>

      {authorization.status === "approved" && authorizationActive && (
        <div className="authorization-approved">
          <FaCheckCircle />
          <div>
            <strong>Payment Authorized</strong>
            <p>
              You can make payment until{" "}
              {new Date(authorization.expiresAt).toLocaleString()}.
            </p>
            {authorization.decisionReason && (
              <p>Manager note: {authorization.decisionReason}</p>
            )}
          </div>
        </div>
      )}

      {authorization.status === "pending" && (
        <div className="authorization-pending">
          <FaClock />
          <div>
            <strong>Authorization Request Pending</strong>
            <p>Your manager has not made a decision yet.</p>
          </div>
        </div>
      )}

      {authorization.status === "rejected" && (
        <div className="authorization-rejected">
          <strong>Authorization Rejected</strong>
          <p>{authorization.decisionReason}</p>
        </div>
      )}

      {role === "client" &&
        !authorizationActive &&
        authorization.status !== "pending" && (
          <>
            <p>
              Your payment is temporarily restricted. Please explain why you
              need additional time and request authorization.
            </p>

            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Explain your payment authorization request..."
              rows={4}
            />

            <button
              type="button"
              disabled={loading}
              onClick={() => submitAction("request")}
            >
              {loading ? "Submitting..." : "Request Payment Authorization"}
            </button>
          </>
        )}

      {role === "manager" && authorization.status === "pending" && (
        <>
          <div className="authorization-request-reason">
            <strong>Client's reason:</strong>
            <p>{authorization.requestReason}</p>
          </div>

          <textarea
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder="Enter your decision explanation..."
            rows={3}
          />

          <div className="authorization-actions">
            <button
              type="button"
              disabled={loading}
              onClick={() => submitAction("approve")}
            >
              Approve for 48 Hours
            </button>

            <button
              type="button"
              disabled={loading}
              onClick={() => submitAction("reject")}
            >
              Reject Request
            </button>
          </div>
        </>
      )}

      {message && <p className="authorization-feedback">{message}</p>}
    </section>
  );
}
