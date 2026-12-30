"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import dynamic from "next/dynamic";

import BackLink from "@/components/common/BackLink";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Toast from "@/components/common/Toast";

import "@/styles/property-details.css";

import {
  FaMoneyBillWave,
  FaHome,
  FaBed,
  FaBath,
  FaRulerCombined,
  FaParking,
  FaMapMarkerAlt,
  FaVideo,
  FaCreditCard,
  FaBuilding,
  FaFileContract,
} from "react-icons/fa";

const PropertyLocationView = dynamic(
  () => import("@/components/properties/PropertyLocationView"),
  {
    ssr: false,
    loading: () => <p>Loading location map...</p>,
  },
);

export default function ClientPropertyDetailsPage() {
  const { id } = useParams();

  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);

  const [requestOpen, setRequestOpen] = useState(false);
  const [requestSubmitting, setRequestSubmitting] = useState(false);

  const [downPayment, setDownPayment] = useState("");
  const [installmentMonths, setInstallmentMonths] = useState("12");
  const [paymentFrequency, setPaymentFrequency] = useState("monthly");
  const [terms, setTerms] = useState("");

  const [toast, setToast] = useState({
    message: "",
    type: "success",
  });

  useEffect(() => {
    async function fetchProperty() {
      try {
        const response = await fetch(`/api/properties/${id}`);
        const data = await response.json();

        if (data.success) {
          setProperty(data.data);

          try {
            await fetch("/api/property-interactions", {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                propertyId: data.data._id,
              }),
            });
          } catch (interactionError) {
            console.error("Failed to record property view:", interactionError);
          }
        } else {
          setToast({
            type: "error",
            message: data.message || "Failed to load property.",
          });
        }
      } catch (error) {
        console.error("Failed to fetch property:", error);

        setToast({
          type: "error",
          message: "Unable to load property details.",
        });
      } finally {
        setLoading(false);
      }
    }

    if (id) fetchProperty();
  }, [id]);

  async function handleContractRequest(event) {
    event.preventDefault();

    if (!property?._id) return;

    if (property.status !== "available") {
      setToast({
        type: "error",
        message: "This property is no longer available.",
      });
      return;
    }

    if (
      property.paymentType === "installment" &&
      (!downPayment || !installmentMonths)
    ) {
      setToast({
        type: "error",
        message: "Please complete the installment payment details.",
      });
      return;
    }

    try {
      setRequestSubmitting(true);

      const response = await fetch("/api/client/contract-requests", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          propertyId: property._id,
          downPayment,
          installmentMonths,
          paymentFrequency,
          terms,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to submit contract request.");
      }

      setRequestOpen(false);
      setDownPayment("");
      setInstallmentMonths("12");
      setPaymentFrequency("monthly");
      setTerms("");

      setToast({
        type: "success",
        message:
          "Your contract request was submitted successfully. Your assigned agent will review it.",
      });
    } catch (error) {
      setToast({
        type: "error",
        message: error.message || "Failed to submit contract request.",
      });
    } finally {
      setRequestSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="property-details-page">
        <LoadingSpinner message="Loading property..." />
      </div>
    );
  }

  if (!property) {
    return (
      <div className="property-details-page">
        <BackLink href="/client/properties" label="Back to Properties" />
        <h2>Property not found.</h2>

        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast({ message: "", type: "success" })}
        />
      </div>
    );
  }

  const image =
    property.images && property.images.length > 0
      ? property.images[0]
      : "/images/property-placeholder.jpg";

  const city = property.location?.city || "-";

  return (
    <div className="property-details-page">
      <Toast
        message={toast.message}
        type={toast.type}
        onClose={() => setToast({ message: "", type: "success" })}
      />

      <BackLink href="/client/properties" label="Back to Properties" />

      <div className="property-details-header">
        <div>
          <h1>{property.title}</h1>
          <p>{city}</p>
        </div>

        <span
          className={`property-status ${
            property.status === "available"
              ? "available"
              : property.status === "sold"
                ? "sold"
                : "pending"
          }`}
        >
          {property.status}
        </span>
      </div>

      <div className="property-main-image">
        <img src={image} alt={property.title || "Property"} />
      </div>

      <div className="property-info-grid">
        <div className="info-card price-card">
          <span>
            <FaMoneyBillWave className="info-icon" />
            Price
          </span>
          <h3>
            {Number(property.price || 0).toLocaleString()}{" "}
            {property.currency || "ETB"}
          </h3>
        </div>

        <div className="info-card">
          <span>
            <FaHome className="info-icon" />
            Property Type
          </span>
          <h3>
            {property.propertyType
              ? property.propertyType.charAt(0).toUpperCase() +
                property.propertyType.slice(1)
              : "-"}
          </h3>
        </div>

        <div className="info-card">
          <span>
            <FaBuilding className="info-icon" />
            Floor
          </span>
          <h3>{property.floorNumber || "-"}</h3>
        </div>

        <div className="info-card">
          <span>
            <FaCreditCard className="info-icon" />
            Payment
          </span>
          <h3>
            {property.paymentType === "full_payment"
              ? "Full Payment"
              : "Installment"}
          </h3>
        </div>

        <div className="info-card">
          <span>
            <FaBed className="info-icon" />
            Bedrooms
          </span>
          <h3>{property.bedrooms || "-"}</h3>
        </div>

        <div className="info-card">
          <span>
            <FaBath className="info-icon" />
            Bathrooms
          </span>
          <h3>{property.bathrooms || "-"}</h3>
        </div>

        <div className="info-card">
          <span>
            <FaRulerCombined className="info-icon" />
            Net Area
          </span>
          <h3>{property.area || "-"} m²</h3>
        </div>

        <div className="info-card">
          <span>
            <FaParking className="info-icon" />
            Parking
          </span>
          <h3>{property.parkingSpace ? "Yes" : "No"}</h3>
        </div>
      </div>

      {/* Client Contract Request */}
      <section className="property-section client-contract-section">
        <div className="client-contract-heading">
          <div>
            <h2>
              <FaFileContract className="section-icon" />
              Contract Request
            </h2>
            <p>
              Interested in purchasing this property? Submit a request for your
              assigned agent to review.
            </p>
          </div>

          <button
            type="button"
            className="client-request-contract-button"
            disabled={property.status !== "available"}
            onClick={() => setRequestOpen((current) => !current)}
          >
            {requestOpen ? "Close Request" : "Request Contract"}
          </button>
        </div>

        {property.status !== "available" && (
          <p className="client-contract-unavailable">
            This property is currently {property.status}. Contract requests
            cannot be submitted.
          </p>
        )}

        {requestOpen && property.status === "available" && (
          <form
            className="client-contract-form"
            onSubmit={handleContractRequest}
          >
            <h3>Submit Your Contract Request</h3>

            <div className="client-contract-property-summary">
              <span>Property</span>
              <strong>{property.title}</strong>

              <span>Property Price</span>
              <strong>
                {Number(property.price).toLocaleString()}{" "}
                {property.currency || "ETB"}
              </strong>

              <span>Payment Type</span>
              <strong>
                {property.paymentType === "installment"
                  ? "Installment"
                  : "Full Payment"}
              </strong>
            </div>

            {property.paymentType === "installment" && (
              <>
                <div className="client-contract-form-group">
                  <label htmlFor="clientDownPayment">Down Payment</label>
                  <input
                    id="clientDownPayment"
                    type="number"
                    min="0"
                    max={Number(property.price) - 0.01}
                    step="0.01"
                    value={downPayment}
                    onChange={(event) => setDownPayment(event.target.value)}
                    placeholder="Enter your proposed down payment"
                    required
                  />
                </div>

                <div className="client-contract-form-group">
                  <label htmlFor="clientInstallmentMonths">
                    Installment Duration (Months)
                  </label>
                  <input
                    id="clientInstallmentMonths"
                    type="number"
                    min="1"
                    step="1"
                    value={installmentMonths}
                    onChange={(event) =>
                      setInstallmentMonths(event.target.value)
                    }
                    required
                  />
                </div>

                <div className="client-contract-form-group">
                  <label htmlFor="clientPaymentFrequency">
                    Payment Frequency
                  </label>

                  <select
                    id="clientPaymentFrequency"
                    value={paymentFrequency}
                    onChange={(event) =>
                      setPaymentFrequency(event.target.value)
                    }
                    required
                  >
                    <option value="monthly">Monthly</option>
                    <option value="quarterly">Quarterly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </>
            )}

            {property.paymentType === "full_payment" && (
              <p className="client-contract-full-payment">
                Your request will use the full property price as the payment
                amount.
              </p>
            )}

            <div className="client-contract-form-group">
              <label htmlFor="clientContractTerms">
                Additional Message (Optional)
              </label>
              <textarea
                id="clientContractTerms"
                rows="4"
                maxLength="1000"
                value={terms}
                onChange={(event) => setTerms(event.target.value)}
                placeholder="Add any questions or preferred contract terms..."
              />
            </div>

            <div className="client-contract-form-actions">
              <button
                type="button"
                className="client-contract-cancel-button"
                disabled={requestSubmitting}
                onClick={() => setRequestOpen(false)}
              >
                Cancel
              </button>

              <button
                type="submit"
                className="client-request-contract-button"
                disabled={requestSubmitting}
              >
                {requestSubmitting ? "Submitting..." : "Submit Request"}
              </button>
            </div>
          </form>
        )}
      </section>

      <div className="property-section">
        <h2>Description</h2>
        <p>{property.description || "No description available."}</p>
      </div>

      <div className="property-section">
        <h2>
          <FaMapMarkerAlt className="section-icon" />
          Location
        </h2>

        <p>
          <strong>City:</strong> {property.location?.city || "-"}
        </p>
        <p>
          <strong>Sub City:</strong> {property.location?.subCity || "-"}
        </p>
        <p>
          <strong>Address:</strong> {property.location?.address || "-"}
        </p>

        <PropertyLocationView
          latitude={property.location?.latitude}
          longitude={property.location?.longitude}
        />
      </div>

      {property.virtualTour && (
        <div className="property-section">
          <h2>
            <FaVideo className="section-icon" />
            Virtual Tour
          </h2>

          <a
            href={property.virtualTour}
            target="_blank"
            rel="noopener noreferrer"
            className="tour-btn"
          >
            Open Virtual Tour
          </a>
        </div>
      )}
    </div>
  );
}
