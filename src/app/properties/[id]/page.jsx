"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import dynamic from "next/dynamic";

import LoadingSpinner from "@/components/common/LoadingSpinner";

import "@/styles/publicproperty-details.css";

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
} from "react-icons/fa";

const PropertyLocationView = dynamic(
  () => import("@/components/properties/PropertyLocationView"),
  {
    ssr: false,
    loading: () => <p>Loading location map...</p>,
  },
);

export default function PublicPropertyPage() {
  const { id } = useParams();

  const [property, setProperty] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    async function fetchProperty() {
      try {
        const response = await fetch(`/api/public/properties/${id}`);
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Property not found.");
        }

        setProperty(result.data);
      } catch (err) {
        setError(err.message || "Unable to load property.");
      } finally {
        setLoading(false);
      }
    }

    if (id) fetchProperty();
  }, [id]);

  if (loading) {
    return (
      <div className="property-details-page">
        <LoadingSpinner message="Loading property..." />
      </div>
    );
  }

  if (error || !property) {
    return (
      <div className="property-details-page">
        <h2>{error || "Property not found."}</h2>
        <Link href="/" className="property-back-link">
          Back to Home
        </Link>
      </div>
    );
  }

  const image = property.images?.[0] || "/images/property-placeholder.jpg";

  const registerUrl = `/register?${new URLSearchParams({
    propertyId: property._id,
    conversion: "qr_code",
  }).toString()}`;

  return (
    <div className="public-property-page">
      <div className="property-details-header">
        <div>
          <span
            className={`property-status property-status-${property.status?.toLowerCase()}`}
          >
            {property.status?.replace(/_/g, " ")}
          </span>

          <h1>{property.title}</h1>
          <p>{property.location?.city || "Location unavailable"}</p>
        </div>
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
          <h3>{property.propertyType || "-"}</h3>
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

      <div className="property-section public-property-interest">
        <h2>Interested in this property?</h2>

        <p>
          Create an account to express your interest and continue with our
          property purchasing process.
        </p>

        <div className="public-property-actions">
          <Link href={registerUrl} className="public-property-btn primary">
            Register to Express Interest
          </Link>

          <Link
            href={`/login?propertyId=${property._id}&conversion=qr_code`}
            className="public-property-btn secondary"
          >
            Already have an account? Login
          </Link>
        </div>
      </div>
    </div>
  );
}
