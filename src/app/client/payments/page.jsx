"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import QRCode from "qrcode";
import {
  FaMoneyBillWave,
  FaCheckCircle,
  FaClock,
  FaExclamationTriangle,
  FaFileInvoiceDollar,
  FaArrowRight,
} from "react-icons/fa";

import "@/styles/client/payments.css";

export default function ClientPaymentsPage() {
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({
    totalExpected: 0,
    totalPaid: 0,
    outstandingBalance: 0,
    totalPayments: 0,
    paidPayments: 0,
    pendingPayments: 0,
    pendingVerificationPayments: 0,
    reviewRequiredPayments: 0,
  });

  const [nextPayment, setNextPayment] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [qrModal, setQrModal] = useState(null);
  const [qrLoadingId, setQrLoadingId] = useState("");
  const [qrError, setQrError] = useState("");

  useEffect(() => {
    async function fetchPayments() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch("/api/client/payments", {
          method: "GET",
          cache: "no-store",
          headers: {
            "Cache-Control": "no-cache",
          },
        });

        const data = await response.json();

        if (!response.ok || !data.success) {
          throw new Error(data.message || "Failed to load payments.");
        }

        setPayments(data.data || []);

        setSummary(
          data.summary || {
            totalExpected: 0,
            totalPaid: 0,
            outstandingBalance: 0,
            totalPayments: 0,
            paidPayments: 0,
            pendingPayments: 0,
            pendingVerificationPayments: 0,
            reviewRequiredPayments: 0,
          },
        );

        setNextPayment(data.nextPayment || null);
      } catch (error) {
        console.error("Failed to fetch client payments:", error);
        setError(error.message);
      } finally {
        setLoading(false);
      }
    }

    fetchPayments();
  }, []);

  function formatAmount(amount) {
    return Number(amount || 0).toLocaleString();
  }

  function formatDate(date) {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  }

  const groupedPayments = payments.reduce((groups, payment) => {
    const propertyId =
      payment.property?._id || payment.property?.title || "unknown";

    if (!groups[propertyId]) {
      groups[propertyId] = {
        title: payment.property?.title || "Other Payments",
        currency: payment.property?.currency || "ETB",
        payments: [],
      };
    }

    groups[propertyId].payments.push(payment);

    return groups;
  }, {});

  function getStatusLabel(status) {
    switch (status) {
      case "pending":
        return "Pending";

      case "pending_verification":
        return "Pending Verification";

      case "paid":
        return "Paid";

      case "rejected":
        return "Rejected";

      case "review_required":
        return "Review Required";

      case "overdue":
        return "Overdue";

      default:
        return status;
    }
  }

  function getStatusIcon(status) {
    switch (status) {
      case "paid":
        return <FaCheckCircle />;

      case "overdue":
        return <FaExclamationTriangle />;

      case "pending_verification":
      case "review_required":
        return <FaClock />;

      default:
        return <FaMoneyBillWave />;
    }
  }
  async function handleShowPaymentQR(payment) {
    try {
      setQrLoadingId(payment._id);
      setQrError("");

      const response = await fetch(
        `/api/client/payments/${payment._id}/chapa/initialize`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        },
      );

      const data = await response.json();

      if (!response.ok || !data.success || !data.checkoutUrl) {
        throw new Error(data.message || "Unable to generate payment QR code.");
      }

      const qrDataUrl = await QRCode.toDataURL(data.checkoutUrl, {
        width: 280,
        margin: 2,
        errorCorrectionLevel: "H",
      });

      setQrModal({
        image: qrDataUrl,
        checkoutUrl: data.checkoutUrl,
        installmentNumber: payment.installmentNumber,
        propertyTitle: payment.property?.title || "Property",
      });
    } catch (error) {
      setQrError(error.message || "Unable to generate QR code.");
    } finally {
      setQrLoadingId("");
    }
  }

  function renderPaymentTable(paymentList, isHistory = false) {
    return (
      <div className="client-payment-table-container">
        <table className="client-payment-table">
          <thead>
            <tr>
              <th>Installment</th>
              <th>Due Date</th>
              <th>Expected</th>
              <th>Paid</th>
              <th>Penalty</th>
              <th>Outstanding</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {paymentList.map((payment) => {
              const isPayable = ["pending", "overdue"].includes(
                payment.paymentStatus,
              );

              return (
                <tr key={payment._id}>
                  <td>#{payment.installmentNumber}</td>

                  <td>{formatDate(payment.dueDate)}</td>

                  <td>
                    {formatAmount(payment.expectedAmount)}{" "}
                    {payment.property?.currency || "ETB"}
                  </td>

                  <td>
                    {formatAmount(payment.paidAmount)}{" "}
                    {payment.property?.currency || "ETB"}
                  </td>

                  <td>
                    {formatAmount(payment.penaltyAmount)}{" "}
                    {payment.property?.currency || "ETB"}
                  </td>

                  <td>
                    <strong>
                      {formatAmount(payment.outstandingAmount)}{" "}
                      {payment.property?.currency || "ETB"}
                    </strong>
                  </td>

                  <td>
                    <span className={`payment-status ${payment.paymentStatus}`}>
                      {getStatusIcon(payment.paymentStatus)}
                      {getStatusLabel(payment.paymentStatus)}
                    </span>

                    {payment.daysOverdue > 0 && !isHistory && (
                      <small className="payment-overdue-days">
                        {payment.daysOverdue} days overdue
                      </small>
                    )}
                  </td>

                  <td>
                    <div className="client-payment-actions">
                      <Link
                        href={`/client/payments/${payment._id}`}
                        className="payment-view-btn"
                      >
                        View
                      </Link>

                      {isPayable && (
                        <>
                          <Link
                            href={`/client/payments/${payment._id}`}
                            className="payment-pay-btn"
                          >
                            Pay Now
                          </Link>

                          {payment.canPay && (
                            <button
                              type="button"
                              className="payment-qr-btn"
                              onClick={() => handleShowPaymentQR(payment)}
                              disabled={qrLoadingId === payment._id}
                            >
                              {qrLoadingId === payment._id
                                ? "Generating..."
                                : "QR Code"}
                            </button>
                          )}
                        </>
                      )}
                    </div>

                    {isPayable && !payment.canPay && (
                      <small className="payment-restricted-note">
                        Manager authorization required
                      </small>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }
  if (loading) {
    return (
      <div className="client-payments-page">
        <LoadingSpinner message="Loading payments..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="client-payments-page">
        <div className="client-payments-error">
          <h2>Unable to Load Payments</h2>

          <p>{error}</p>

          <button type="button" onClick={() => window.location.reload()}>
            Try Again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="client-payments-page">
      {/* Header */}

      <div className="client-payments-header">
        <div>
          <span className="client-payments-eyebrow">FINANCIAL OVERVIEW</span>

          <h1>Payments</h1>

          <p>Track your property payments and installment schedule.</p>
        </div>
      </div>

      {/* Summary */}

      <div className="payment-summary-grid">
        <div className="payment-summary-card">
          <div className="payment-summary-icon">
            <FaFileInvoiceDollar />
          </div>

          <div>
            <span>Total Expected</span>

            <strong>{formatAmount(summary.totalExpected)} ETB</strong>
          </div>
        </div>

        <div className="payment-summary-card">
          <div className="payment-summary-icon">
            <FaCheckCircle />
          </div>

          <div>
            <span>Total Paid</span>

            <strong>{formatAmount(summary.totalPaid)} ETB</strong>
          </div>
        </div>

        <div className="payment-summary-card outstanding">
          <div className="payment-summary-icon">
            <FaMoneyBillWave />
          </div>

          <div>
            <span>Outstanding Balance</span>

            <strong>{formatAmount(summary.outstandingBalance)} ETB</strong>
          </div>
        </div>

        <div className="payment-summary-card">
          <div className="payment-summary-icon">
            <FaClock />
          </div>

          <div>
            <span>Installments</span>

            <strong>
              {summary.paidPayments} / {summary.totalPayments}
            </strong>
          </div>
        </div>
      </div>

      {/* Next payment */}

      {nextPayment && (
        <section className="next-payment-card">
          <div className="next-payment-content">
            <span className="next-payment-label">NEXT PAYMENT</span>

            <h2>
              {formatAmount(nextPayment.expectedAmount)}{" "}
              {nextPayment.property?.currency || "ETB"}
            </h2>

            <p>
              Installment #{nextPayment.installmentNumber}
              {" · "}
              Due {formatDate(nextPayment.dueDate)}
            </p>

            <span
              className={`payment-status-badge ${nextPayment.paymentStatus}`}
            >
              {getStatusIcon(nextPayment.paymentStatus)}

              {getStatusLabel(nextPayment.paymentStatus)}
            </span>
          </div>

          {(nextPayment.paymentStatus === "pending" ||
            nextPayment.paymentStatus === "overdue") && (
            <Link
              href={`/client/payments/${nextPayment._id}`}
              className="next-payment-btn"
            >
              Make Payment
              <FaArrowRight />
            </Link>
          )}
        </section>
      )}

      {/* Payments */}

      <section className="payments-section">
        <div className="payments-section-header">
          <div>
            <h2>Payment Schedule</h2>

            <p>View your installment history and upcoming payments.</p>
          </div>
        </div>

        {payments.length === 0 ? (
          <div className="payments-empty">
            <FaMoneyBillWave />

            <h3>No Payments Yet</h3>

            <p>
              Your payment installments will appear here once they are created.
            </p>
          </div>
        ) : (
          <div className="property-payment-groups">
            {Object.entries(groupedPayments).map(([propertyId, group]) => {
              const sortedPayments = [...group.payments].sort(
                (a, b) => new Date(a.dueDate) - new Date(b.dueDate),
              );

              const paidPayments = sortedPayments.filter(
                (payment) => payment.paymentStatus === "paid",
              );

              const scheduledPayments = sortedPayments.filter(
                (payment) => payment.paymentStatus !== "paid",
              );

              return (
                <section className="property-payment-group" key={propertyId}>
                  <div className="property-payment-header">
                    <div>
                      <h3>{group.title}</h3>
                      <p>
                        {scheduledPayments.length} scheduled ·{" "}
                        {paidPayments.length} paid
                      </p>
                    </div>
                  </div>

                  {scheduledPayments.length > 0 && (
                    <div className="payment-subsection">
                      <div className="payment-subsection-header">
                        <h4>Current Payment Schedule</h4>
                        <span>{scheduledPayments.length} remaining</span>
                      </div>

                      <div className="payment-list">
                        {renderPaymentTable(scheduledPayments)}
                      </div>
                    </div>
                  )}

                  {paidPayments.length > 0 && (
                    <div className="payment-subsection payment-history-section">
                      <div className="payment-subsection-header">
                        <h4>Payment History</h4>
                        <span>{paidPayments.length} completed</span>
                      </div>

                      <div className="payment-list">
                        {renderPaymentTable(paidPayments, true)}
                      </div>
                    </div>
                  )}
                </section>
              );
            })}
          </div>
        )}
      </section>
      {qrError && (
        <div className="payment-qr-error">
          {qrError}
          <button type="button" onClick={() => setQrError("")}>
            Close
          </button>
        </div>
      )}

      {qrModal && (
        <div className="payment-qr-overlay" onClick={() => setQrModal(null)}>
          <div
            className="payment-qr-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="payment-qr-close"
              onClick={() => setQrModal(null)}
              aria-label="Close QR code"
            >
              ×
            </button>

            <span>SCAN TO PAY</span>
            <h2>{qrModal.propertyTitle}</h2>
            <p>Installment #{qrModal.installmentNumber}</p>

            <img src={qrModal.image} alt="Chapa payment QR code" />

            <p className="payment-qr-instruction">
              Scan this QR code with your phone to open the secure Chapa
              checkout.
            </p>

            <a
              href={qrModal.checkoutUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="payment-qr-open-link"
            >
              Open Chapa Checkout
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
