"use client";

import { useCallback, useEffect, useState } from "react";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Toast from "@/components/common/Toast";
import ConfirmToast from "@/components/common/ConfirmToast";

import {
  FaFileContract,
  FaClock,
  FaCheckCircle,
  FaTimesCircle,
  FaPaperPlane,
} from "react-icons/fa";

import "@/styles/agent/contract-requests.css";

export default function AgentContractRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [notes, setNotes] = useState({});
  const [loading, setLoading] = useState(true);
  const [submittingId, setSubmittingId] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState({
    message: "",
    type: "success",
  });
  const [confirmation, setConfirmation] = useState(null);

  const fetchRequests = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const response = await fetch("/api/agent/contract-requests/my");
      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load contract requests.");
      }

      setRequests(result.data || []);
    } catch (error) {
      console.error("Fetch contract requests error:", error);
      setError(error.message || "Failed to load contract requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  function handleReview(requestId, action) {
    const agentNote = (notes[requestId] || "").trim();

    if (action === "reject" && !agentNote) {
      setToast({
        message: "Please provide a reason before rejecting this request.",
        type: "error",
      });
      return;
    }

    const isForward = action === "forward";

    setConfirmation({
      title: isForward
        ? "Forward request to manager?"
        : "Reject client request?",
      message: isForward
        ? "Are you sure you want to forward this contract request to the manager for review?"
        : "Are you sure you want to reject this client contract request? The rejection reason will be shared with the client.",
      confirmText: isForward ? "Yes, forward request" : "Yes, reject request",
      cancelText: "Cancel",
      variant: isForward ? "success" : "warning",
      onConfirm: () => performReview(requestId, action, agentNote),
    });
  }

  async function performReview(requestId, action, agentNote) {
    try {
      setSubmittingId(requestId);

      const response = await fetch(
        `/api/agent/contract-requests/${requestId}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            action,
            agentNote,
          }),
        },
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to review request.");
      }

      setToast({
        message: result.message,
        type: "success",
      });

      setNotes((previous) => {
        const updated = { ...previous };
        delete updated[requestId];
        return updated;
      });

      await fetchRequests();

      return true;
    } catch (error) {
      console.error("Contract request review error:", error);

      setToast({
        message: error.message || "Failed to review contract request.",
        type: "error",
      });

      return false;
    } finally {
      setSubmittingId("");
    }
  }

  const pendingReviewCount = requests.filter(
    (request) => request.workflowStatus === "awaiting_agent_review",
  ).length;

  const forwardedCount = requests.filter(
    (request) => request.workflowStatus === "pending_manager_review",
  ).length;

  const approvedCount = requests.filter(
    (request) =>
      request.status === "approved" || request.workflowStatus === "approved",
  ).length;

  const rejectedCount = requests.filter(
    (request) =>
      request.status === "rejected" || request.workflowStatus === "rejected",
  ).length;

  function formatDate(date) {
    if (!date) return "-";
    return new Date(date).toLocaleDateString();
  }

  function formatPrice(amount, currency = "ETB") {
    return `${Number(amount || 0).toLocaleString()} ${currency}`;
  }

  function getWorkflowLabel(request) {
    const labels = {
      awaiting_agent_review: "Awaiting Agent Review",
      pending_manager_review: "Pending Manager Review",
      approved: "Approved",
      rejected: "Rejected",
      contract_created: "Contract Created",
    };

    return (
      labels[request.workflowStatus] ||
      request.status?.replaceAll("_", " ") ||
      "Pending"
    );
  }

  const canReview = (request) =>
    request.workflowStatus === "awaiting_agent_review" &&
    request.status === "pending";

  if (loading) {
    return (
      <div className="agent-contract-requests-page">
        <LoadingSpinner message="Loading contract requests..." />
      </div>
    );
  }

  return (
    <div className="agent-contract-requests-page">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />
      {confirmation && (
        <ConfirmToast {...confirmation} onClose={() => setConfirmation(null)} />
      )}
      <div className="agent-contract-requests-header">
        <div>
          <span>AGENT WORKSPACE</span>
          <h1>Contract Requests</h1>
          <p>
            Review client contract requests and forward them to the manager.
          </p>
        </div>
      </div>

      {error && (
        <div className="agent-contract-requests-error">
          <p>{error}</p>
          <button type="button" onClick={fetchRequests}>
            Try Again
          </button>
        </div>
      )}

      {!error && (
        <>
          <div className="agent-contract-request-stats">
            <div className="agent-contract-stat-card">
              <div className="agent-contract-stat-icon">
                <FaFileContract />
              </div>
              <div>
                <span>Total Requests</span>
                <strong>{requests.length}</strong>
              </div>
            </div>

            <div className="agent-contract-stat-card">
              <div className="agent-contract-stat-icon pending">
                <FaClock />
              </div>
              <div>
                <span>Awaiting Your Review</span>
                <strong>{pendingReviewCount}</strong>
              </div>
            </div>

            <div className="agent-contract-stat-card">
              <div className="agent-contract-stat-icon approved">
                <FaCheckCircle />
              </div>
              <div>
                <span>Forwarded to Manager</span>
                <strong>{forwardedCount}</strong>
              </div>
            </div>

            <div className="agent-contract-stat-card">
              <div className="agent-contract-stat-icon rejected">
                <FaTimesCircle />
              </div>
              <div>
                <span>Rejected</span>
                <strong>{rejectedCount}</strong>
              </div>
            </div>
          </div>

          <section className="agent-contract-requests-table-card">
            <div className="agent-contract-requests-table-header">
              <div>
                <span>CLIENT REQUESTS</span>
                <h2>Contract Request History</h2>
              </div>
              <span>{requests.length} requests</span>
            </div>

            {requests.length === 0 ? (
              <div className="agent-contract-requests-empty">
                <FaFileContract />
                <h3>No Contract Requests Yet</h3>
                <p>
                  Client requests and contract requests you submit will appear
                  here.
                </p>
              </div>
            ) : (
              <div className="agent-contract-request-list">
                {requests.map((request) => (
                  <article
                    className="agent-contract-request-card"
                    key={request._id}
                  >
                    <div className="agent-contract-request-card-header">
                      <div>
                        <span>CLIENT</span>
                        <h3>{request.lead?.fullName || "Lead unavailable"}</h3>
                        <p>{request.lead?.email || "-"}</p>
                        <p>{request.lead?.phone || "-"}</p>
                      </div>

                      <span
                        className={`agent-contract-request-status ${
                          request.workflowStatus || request.status
                        }`}
                      >
                        {getWorkflowLabel(request)}
                      </span>
                    </div>

                    <div className="agent-contract-request-details">
                      <div>
                        <span>Property</span>
                        <strong>
                          {request.property?.title || "Property unavailable"}
                        </strong>
                      </div>

                      <div>
                        <span>Property Price</span>
                        <strong>
                          {formatPrice(request.propertyPrice, request.currency)}
                        </strong>
                      </div>

                      <div>
                        <span>Payment Type</span>
                        <strong>
                          {request.paymentType?.replaceAll("_", " ")}
                        </strong>
                      </div>

                      <div>
                        <span>Down Payment</span>
                        <strong>
                          {formatPrice(request.downPayment, request.currency)}
                        </strong>
                      </div>

                      {request.paymentType === "installment" && (
                        <>
                          <div>
                            <span>Installment Duration</span>
                            <strong>{request.installmentMonths} months</strong>
                          </div>

                          <div>
                            <span>Payment Frequency</span>
                            <strong>{request.paymentFrequency}</strong>
                          </div>
                        </>
                      )}

                      <div>
                        <span>Submitted</span>
                        <strong>{formatDate(request.createdAt)}</strong>
                      </div>

                      <div>
                        <span>Manager Review</span>
                        <strong>
                          {request.reviewedBy?.name || "Not reviewed yet"}
                        </strong>
                      </div>
                    </div>

                    {request.terms && (
                      <div className="agent-contract-client-message">
                        <span>Client Message</span>
                        <p>{request.terms}</p>
                      </div>
                    )}

                    {request.agentNote && (
                      <div className="agent-contract-client-message">
                        <span>Agent Review Note</span>
                        <p>{request.agentNote}</p>
                      </div>
                    )}

                    {canReview(request) ? (
                      <div className="agent-contract-review-area">
                        <label htmlFor={`agent-note-${request._id}`}>
                          Agent Review Note / Rejection Reason
                        </label>

                        <textarea
                          id={`agent-note-${request._id}`}
                          rows={3}
                          maxLength={1000}
                          value={notes[request._id] || ""}
                          onChange={(event) =>
                            setNotes((previous) => ({
                              ...previous,
                              [request._id]: event.target.value,
                            }))
                          }
                          placeholder="Add your review note. A reason is required if you reject the request."
                        />

                        <div className="agent-contract-review-actions">
                          <button
                            type="button"
                            className="agent-contract-forward-button"
                            disabled={submittingId === request._id}
                            onClick={() => handleReview(request._id, "forward")}
                          >
                            <FaPaperPlane />
                            {submittingId === request._id
                              ? "Processing..."
                              : "Forward to Manager"}
                          </button>

                          <button
                            type="button"
                            className="agent-contract-reject-button"
                            disabled={submittingId === request._id}
                            onClick={() => handleReview(request._id, "reject")}
                          >
                            <FaTimesCircle />
                            Reject Request
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="agent-contract-forwarded-info">
                        {request.workflowStatus === "pending_manager_review" ? (
                          <p>
                            <FaClock /> Forwarded to manager on{" "}
                            {formatDate(request.forwardedToManagerAt)}. Waiting
                            for manager decision.
                          </p>
                        ) : request.status === "approved" ? (
                          <p>
                            <FaCheckCircle /> Manager approved this request.
                          </p>
                        ) : request.status === "rejected" ? (
                          <p>
                            <FaTimesCircle /> Request rejected.
                            {request.rejectionReason
                              ? ` Reason: ${request.rejectionReason}`
                              : ""}
                          </p>
                        ) : request.status === "contract_created" ||
                          request.workflowStatus === "contract_created" ? (
                          <p>
                            <FaCheckCircle /> Contract has been created.
                          </p>
                        ) : (
                          <p>{getWorkflowLabel(request)}</p>
                        )}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
