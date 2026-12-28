"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Toast from "@/components/common/Toast";
import QRCode from "qrcode";

import {
  FaBed,
  FaBath,
  FaRulerCombined,
  FaHeart,
  FaMapMarkerAlt,
  FaTimes,
  FaUser,
  FaEnvelope,
  FaPhone,
  FaCalendarAlt,
  FaQrcode,
  FaDownload,
  FaPrint,
  FaCopy,
} from "react-icons/fa";

import "@/styles/agent/assigned-properties.css";

export default function AgentAssignedPropertiesPage() {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [selectedInterestProperty, setSelectedInterestProperty] =
    useState(null);
  const [selectedQrProperty, setSelectedQrProperty] = useState(null);
  const [qrImage, setQrImage] = useState("");
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState("");

  const openQrModal = async (property) => {
    try {
      setSelectedQrProperty(property);
      setQrImage("");
      setQrError("");
      setQrLoading(true);

      const propertyUrl = `${window.location.origin}/properties/${property._id}`;

      const qrData = await QRCode.toDataURL(propertyUrl, {
        width: 400,
        margin: 2,
        errorCorrectionLevel: "H",
        color: {
          dark: "#26382f",
          light: "#ffffff",
        },
      });

      setQrImage(qrData);
    } catch (error) {
      console.error("QR Code generation failed:", error);
      setQrError("Unable to generate QR Code. Please try again.");
    } finally {
      setQrLoading(false);
    }
  };

  const closeQrModal = () => {
    setSelectedQrProperty(null);
    setQrImage("");
    setQrError("");
  };

  const downloadQrCode = () => {
    if (!qrImage || !selectedQrProperty) return;

    const link = document.createElement("a");
    link.href = qrImage;
    link.download = `QR-${selectedQrProperty.title.replace(
      /[^a-z0-9]/gi,
      "-",
    )}.png`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const copyPropertyLink = async () => {
    if (!selectedQrProperty) return;

    const propertyUrl = `${window.location.origin}/properties/${selectedQrProperty._id}`;

    try {
      // Primary clipboard method
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(propertyUrl);
      } else {
        // Fallback for browsers that block the Clipboard API
        const textArea = document.createElement("textarea");

        textArea.value = propertyUrl;
        textArea.style.position = "fixed";
        textArea.style.left = "-9999px";

        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();

        const copied = document.execCommand("copy");
        document.body.removeChild(textArea);

        if (!copied) {
          throw new Error("Browser could not copy the property link.");
        }
      }

      setToast({
        type: "success",
        message: "Property link copied successfully!",
      });
    } catch (error) {
      console.error("Copy property link error:", error);

      setToast({
        type: "error",
        message: "Unable to copy the property link. Please copy it manually.",
      });
    }
  };

  const printQrCode = () => {
    if (!qrImage || !selectedQrProperty) return;

    const printWindow = window.open("", "_blank", "width=600,height=700");

    if (!printWindow) {
      setToast({
        type: "error",
        message: "Please allow pop-ups to print the QR Code.",
      });
      return;
    }

    printWindow.document.write(`
    <!DOCTYPE html>
    <html>
      <head>
        <title>Property QR Code</title>
        <style>
          body {
            font-family: Arial, sans-serif;
            text-align: center;
            padding: 40px;
            color: #26382f;
          }
          img {
            width: 300px;
            height: 300px;
            margin: 20px auto;
          }
          h2 {
            font-size: 22px;
          }
          p {
            color: #777;
          }
          @media print {
            body { padding: 20px; }
          }
        </style>
      </head>
      <body>
        <h2>${selectedQrProperty.title.replace(/[<>&"']/g, "")}</h2>
        <p>Scan to view property details</p>
        <img src="${qrImage}" alt="Property QR Code" />
        <p>Real Estate CRM System</p>
        <script>
          window.onload = function() {
            window.print();
          };
        </script>
      </body>
    </html>
  `);

    printWindow.document.close();
  };

  useEffect(() => {
    async function loadProperties() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch("/api/agent/properties");

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to load assigned properties.",
          );
        }

        setProperties(result.data || []);
      } catch (error) {
        console.error("Failed to load assigned properties:", error);

        setError(error.message || "Failed to load assigned properties.");
      } finally {
        setLoading(false);
      }
    }

    loadProperties();
  }, []);

  if (loading) {
    return (
      <div className="agent-assigned-properties-page">
        <div className="agent-assigned-properties-header">
          <span>PROPERTY MANAGEMENT</span>
          <h1>Assigned Properties</h1>
          <p>Properties currently assigned to you.</p>
        </div>

        <div className="agent-properties-state">
          <LoadingSpinner message="Loading assigned properties..." />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="agent-assigned-properties-page">
        {toast && (
          <Toast
            message={toast.message}
            type={toast.type}
            onClose={() => setToast(null)}
          />
        )}
        <div className="agent-assigned-properties-header">
          <span>PROPERTY MANAGEMENT</span>
          <h1>Assigned Properties</h1>
          <p>Properties currently assigned to you.</p>
        </div>

        <div className="agent-properties-state">
          <p>{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="agent-assigned-properties-page">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
      <div className="agent-assigned-properties-header">
        <div>
          <span>PROPERTY MANAGEMENT</span>

          <h1>Assigned Properties</h1>

          <p>
            Manage the properties assigned to you and monitor client interest.
          </p>
        </div>

        <div className="agent-assigned-properties-count">
          <strong>{properties.length}</strong>
          <span>Assigned</span>
        </div>
      </div>

      {properties.length === 0 ? (
        <div className="agent-properties-state">
          <h2>No properties assigned</h2>

          <p>Properties assigned to you by a manager will appear here.</p>
        </div>
      ) : (
        <div className="agent-assigned-properties-grid">
          {properties.map((property) => (
            <article
              className="agent-assigned-property-card"
              key={property._id}
            >
              <div className="agent-property-image">
                <img
                  src={
                    property.images?.[0] || "/images/property-placeholder.jpg"
                  }
                  alt={property.title}
                />

                <span className={`agent-property-status ${property.status}`}>
                  {property.status}
                </span>

                <div className="agent-property-save-count">
                  <FaHeart />
                  <span>{property.saveCount || 0}</span>
                </div>
              </div>

              <div className="agent-property-content">
                <div className="agent-property-heading">
                  <div>
                    <span className="agent-property-type">
                      {property.propertyType}
                    </span>

                    <h2>{property.title}</h2>
                  </div>
                </div>

                <div className="agent-property-location">
                  <FaMapMarkerAlt />

                  <span>
                    {property.location?.subCity
                      ? `${property.location.subCity}, `
                      : ""}
                    {property.location?.city || "Location unavailable"}
                  </span>
                </div>

                <div className="agent-property-price">
                  {Number(property.price || 0).toLocaleString()}{" "}
                  {property.currency}
                </div>

                <div className="agent-property-details">
                  <span>
                    <FaBed />
                    {property.bedrooms || 0} Beds
                  </span>

                  <span>
                    <FaBath />
                    {property.bathrooms || 0} Baths
                  </span>

                  <span>
                    <FaRulerCombined />
                    {property.area || 0} m²
                  </span>
                </div>

                <div className="agent-property-interest">
                  <div>
                    <FaHeart />

                    <span>
                      <strong>{property.saveCount || 0}</strong> Saves
                    </span>
                  </div>

                  <span>Client interest</span>
                </div>

                <div className="agent-property-actions">
                  <Link
                    href={`/agent/properties/${property._id}`}
                    className="agent-view-property-btn"
                  >
                    View Property
                  </Link>

                  <button
                    type="button"
                    className="agent-view-interest-btn"
                    onClick={() => setSelectedInterestProperty(property)}
                  >
                    View Interest
                  </button>
                  <button
                    type="button"
                    className="agent-view-qr-btn"
                    onClick={() => openQrModal(property)}
                  >
                    <FaQrcode />
                    QR Code
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedInterestProperty && (
        <div
          className="agent-interest-modal-overlay"
          onClick={() => setSelectedInterestProperty(null)}
        >
          <div
            className="agent-interest-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="agent-interest-modal-header">
              <div>
                <span>PROPERTY INTEREST</span>
                <h2>Interest Details</h2>
                <p>{selectedInterestProperty.title}</p>
              </div>

              <button
                type="button"
                className="agent-interest-modal-close"
                onClick={() => setSelectedInterestProperty(null)}
                aria-label="Close modal"
              >
                <FaTimes />
              </button>
            </div>

            <div className="agent-interest-summary">
              <div>
                <FaUser />
                <strong>
                  {selectedInterestProperty.interestDetails?.leads?.length || 0}
                </strong>
                <span>Interested Clients</span>
              </div>

              <div>
                <FaHeart />
                <strong>
                  {selectedInterestProperty.interestDetails?.savedBy?.length ||
                    0}
                </strong>
                <span>Saved This Property</span>
              </div>
            </div>

            {/* Interested clients from the Leads collection */}
            <section className="agent-interest-section">
              <div className="agent-interest-section-heading">
                <h3>Interested Clients</h3>
                <span>
                  {selectedInterestProperty.interestDetails?.leads?.length || 0}
                </span>
              </div>

              {selectedInterestProperty.interestDetails?.leads?.length > 0 ? (
                <div className="agent-interest-list">
                  {selectedInterestProperty.interestDetails.leads.map(
                    (lead) => (
                      <article className="agent-interest-client" key={lead._id}>
                        <div className="agent-interest-client-top">
                          <div className="agent-interest-avatar">
                            <FaUser />
                          </div>

                          <div className="agent-interest-client-info">
                            <h4>{lead.name || "Unknown Client"}</h4>
                            <span>{lead.source?.replaceAll("_", " ")}</span>
                          </div>

                          <span
                            className={`agent-interest-status ${lead.status}`}
                          >
                            {lead.status}
                          </span>
                        </div>

                        <div className="agent-interest-contact">
                          {lead.email && (
                            <span>
                              <FaEnvelope />
                              {lead.email}
                            </span>
                          )}

                          {lead.phone && (
                            <span>
                              <FaPhone />
                              {lead.phone}
                            </span>
                          )}

                          <span>
                            <FaCalendarAlt />
                            {lead.createdAt
                              ? new Date(lead.createdAt).toLocaleDateString()
                              : "Date unavailable"}
                          </span>
                        </div>

                        <div className="agent-interest-lead-score">
                          Lead Score: <strong>{lead.leadScore ?? 0}</strong>
                        </div>

                        {lead.notes && (
                          <p className="agent-interest-notes">{lead.notes}</p>
                        )}
                      </article>
                    ),
                  )}
                </div>
              ) : (
                <div className="agent-interest-empty">
                  No clients have submitted an interest request for this
                  property.
                </div>
              )}
            </section>

            {/* Actual clients who saved the property */}
            <section className="agent-interest-section">
              <div className="agent-interest-section-heading">
                <h3>Clients Who Saved This Property</h3>
                <span>
                  {selectedInterestProperty.interestDetails?.savedBy?.length ||
                    0}
                </span>
              </div>

              {selectedInterestProperty.interestDetails?.savedBy?.length > 0 ? (
                <div className="agent-interest-list">
                  {selectedInterestProperty.interestDetails.savedBy.map(
                    (client) => (
                      <article
                        className="agent-interest-client"
                        key={client._id}
                      >
                        <div className="agent-interest-client-top">
                          <div className="agent-interest-avatar saved">
                            <FaHeart />
                          </div>

                          <div className="agent-interest-client-info">
                            <h4>{client.name}</h4>
                            <span>Saved property</span>
                          </div>
                        </div>

                        <div className="agent-interest-contact">
                          {client.email && (
                            <span>
                              <FaEnvelope />
                              {client.email}
                            </span>
                          )}

                          {client.phone && (
                            <span>
                              <FaPhone />
                              {client.phone}
                            </span>
                          )}

                          <span>
                            <FaCalendarAlt />
                            {client.savedAt
                              ? new Date(client.savedAt).toLocaleDateString()
                              : "Date unavailable"}
                          </span>
                        </div>
                      </article>
                    ),
                  )}
                </div>
              ) : (
                <div className="agent-interest-empty">
                  No clients have saved this property yet.
                </div>
              )}
            </section>

            <div className="agent-interest-modal-footer">
              <button
                type="button"
                onClick={() => setSelectedInterestProperty(null)}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {selectedQrProperty && (
        <div className="agent-qr-modal-overlay" onClick={closeQrModal}>
          <div
            className="agent-qr-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="agent-qr-close"
              onClick={closeQrModal}
              aria-label="Close QR Code modal"
            >
              <FaTimes />
            </button>

            <div className="agent-qr-header">
              <span>PROPERTY SHARING</span>
              <h2>Property QR Code</h2>
              <p>{selectedQrProperty.title}</p>
            </div>

            <div className="agent-qr-image-container">
              {qrLoading ? (
                <p>Generating QR Code...</p>
              ) : qrError ? (
                <p className="agent-qr-error">{qrError}</p>
              ) : qrImage ? (
                <img
                  src={qrImage}
                  alt={`QR Code for ${selectedQrProperty.title}`}
                />
              ) : null}
            </div>

            <p className="agent-qr-instruction">
              Scan this QR Code with a phone camera to view the property
              details.
            </p>

            <div className="agent-qr-actions">
              <button
                type="button"
                onClick={downloadQrCode}
                disabled={!qrImage || qrLoading}
              >
                <FaDownload />
                Download
              </button>

              <button
                type="button"
                onClick={printQrCode}
                disabled={!qrImage || qrLoading}
              >
                <FaPrint />
                Print
              </button>

              <button type="button" onClick={copyPropertyLink}>
                <FaCopy />
                Copy Link
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
