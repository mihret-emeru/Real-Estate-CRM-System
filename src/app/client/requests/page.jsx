"use client";

import { useCallback, useEffect, useState } from "react";
import {
  FaFileContract,
  FaCalendarAlt,
  FaClock,
  FaCheckCircle,
  FaTimesCircle,
  FaSyncAlt,
} from "react-icons/fa";

import LoadingSpinner from "@/components/common/LoadingSpinner";
import "@/styles/client/requests.css";

export default function ClientRequestsPage() {
  const [contractRequests, setContractRequests] = useState([]);
  const [viewingRequests, setViewingRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchRequests = useCallback(async () => {
    try {
      setError("");

      const response = await fetch("/api/client/requests", {
        cache: "no-store",
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to load requests.");
      }

      setContractRequests(result.data.contractRequests || []);
      setViewingRequests(result.data.viewingRequests || []);
    } catch (error) {
      console.error("Client requests error:", error);
      setError(error.message || "Failed to load requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  function formatDate(date) {
    if (!date) return "-";

    return new Date(date).toLocaleDateString();
  }

  function formatStatus(status) {
    if (!status) return "Unknown";

    return status.replaceAll("_", " ");
  }

  function getStatusClass(status) {
    return String(status || "unknown")
      .toLowerCase()
      .replaceAll("_", "-");
  }

  function getStatusIcon(status) {
    if (
      ["approved", "accepted", "contract_created", "completed"].includes(status)
    ) {
      return <FaCheckCircle />;
    }

    if (["rejected", "declined", "cancelled"].includes(status)) {
      return <FaTimesCircle />;
    }

    return <FaClock />;
  }

  if (loading) {
    return (
      <div className="client-requests-page">
        <LoadingSpinner message="Loading your requests..." />
      </div>
    );
  }

  return (
    <div className="client-requests-page">
      <div className="client-requests-header">
        <div>
          <span>CLIENT WORKSPACE</span>
          <h1>My Requests</h1>
          <p>Track your property contract and viewing requests.</p>
        </div>

        <button
          type="button"
          className="client-requests-refresh"
          onClick={() => {
            setLoading(true);
            fetchRequests();
          }}
        >
          <FaSyncAlt />
          Refresh
        </button>
      </div>

      {error && (
        <div className="client-requests-error">
          <p>{error}</p>
          <button type="button" onClick={fetchRequests}>
            Try Again
          </button>
        </div>
      )}

      {!error && (
        <>
          {/* CONTRACT REQUESTS */}
          <section className="client-request-section">
            <div className="client-request-section-header">
              <div className="client-request-section-icon">
                <FaFileContract />
              </div>

              <div>
                <h2>Contract Requests</h2>
                <p>Track your contract request progress and decisions.</p>
              </div>

              <span className="client-request-count">
                {contractRequests.length} requests
              </span>
            </div>

            {contractRequests.length === 0 ? (
              <div className="client-request-empty">
                <FaFileContract />
                <h3>No Contract Requests</h3>
                <p>
                  Contract requests you submit for properties will appear here.
                </p>
              </div>
            ) : (
              <div className="client-request-list">
                {contractRequests.map((request) => (
                  <article className="client-request-card" key={request._id}>
                    <div className="client-request-card-main">
                      <div>
                        <h3>
                          {request.property?.title || "Property unavailable"}
                        </h3>

                        <p>Agent: {request.agent?.name || "Not assigned"}</p>

                        <p>Requested: {formatDate(request.createdAt)}</p>

                        {request.contract?.contractNumber && (
                          <p>Contract: {request.contract.contractNumber}</p>
                        )}

                        {(request.rejectionReason ||
                          (request.status === "rejected" &&
                            request.agentNote)) && (
                          <p className="client-request-note">
                            Rejection Reason:{" "}
                            {request.rejectionReason || request.agentNote}
                          </p>
                        )}
                      </div>

                      <span
                        className={`client-request-status ${getStatusClass(request.status)}`}
                      >
                        {getStatusIcon(request.status)}
                        {formatStatus(request.status)}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* VIEWING REQUESTS */}
          <section className="client-request-section">
            <div className="client-request-section-header">
              <div className="client-request-section-icon viewing">
                <FaCalendarAlt />
              </div>

              <div>
                <h2>Viewing Requests</h2>
                <p>Track your requested property viewing appointments.</p>
              </div>

              <span className="client-request-count">
                {viewingRequests.length} requests
              </span>
            </div>

            {viewingRequests.length === 0 ? (
              <div className="client-request-empty">
                <FaCalendarAlt />
                <h3>No Viewing Requests</h3>
                <p>Property viewing requests you submit will appear here.</p>
              </div>
            ) : (
              <div className="client-request-list">
                {viewingRequests.map((request) => (
                  <article className="client-request-card" key={request._id}>
                    <div className="client-request-card-main">
                      <div>
                        <h3>
                          {request.property?.title || "Property unavailable"}
                        </h3>

                        <p>Agent: {request.agent?.name || "Not assigned"}</p>

                        <p>
                          Requested date: {formatDate(request.requestedDate)}
                        </p>

                        <p>Requested time: {request.requestedTime || "-"}</p>

                        {request.scheduledDate && (
                          <p className="client-request-scheduled">
                            Confirmed date: {formatDate(request.scheduledDate)}
                            {request.scheduledTime
                              ? ` at ${request.scheduledTime}`
                              : ""}
                          </p>
                        )}

                        {request.agentNote && (
                          <p className="client-request-note">
                            Agent note: {request.agentNote}
                          </p>
                        )}
                      </div>

                      <span
                        className={`client-request-status ${getStatusClass(request.status)}`}
                      >
                        {getStatusIcon(request.status)}
                        {formatStatus(request.status)}
                      </span>
                    </div>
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
