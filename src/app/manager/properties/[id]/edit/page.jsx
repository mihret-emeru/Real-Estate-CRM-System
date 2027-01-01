"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import CustomDropdown from "@/components/common/CustomDropdown";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import BackLink from "@/components/common/BackLink";
import Toast from "@/components/common/Toast";
import dynamic from "next/dynamic";
import "@/styles/add-property.css";

const PropertyLocationPicker = dynamic(
  () => import("@/components/properties/PropertyLocationPicker"),
  {
    ssr: false,
    loading: () => <p>Loading map...</p>,
  },
);

export default function EditPropertyPage() {
  const { id } = useParams();
  const router = useRouter();

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    propertyType: "",
    status: "available",
    price: "",
    currency: "ETB",
    paymentType: "full_payment",

    city: "",
    subCity: "",
    address: "",
    latitude: "",
    longitude: "",

    bedrooms: "",
    bathrooms: "",
    floorNumber: "",
    totalFloors: "",
    area: "",

    parkingSpace: false,

    virtualTour: "",
    ownerPhone: "",
    assignedAgent: "",
  });
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [selectedImages, setSelectedImages] = useState([]);
  const [imagePreview, setImagePreview] = useState([]);
  const [agents, setAgents] = useState([]);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    async function fetchProperty() {
      try {
        const response = await fetch(`/api/properties/${id}`);

        const data = await response.json();

        const property = data.data;

        setFormData({
          title: property.title || "",
          description: property.description || "",
          propertyType: property.propertyType || "",
          status: property.status || "available",

          price: property.price || "",
          currency: property.currency || "ETB",
          paymentType: property.paymentType || "full_payment",

          city: property.location?.city || "",
          subCity: property.location?.subCity || "",
          address: property.location?.address || "",
          latitude: property.location?.latitude || "",

          longitude: property.location?.longitude || "",

          bedrooms: property.bedrooms || "",
          bathrooms: property.bathrooms || "",
          floorNumber: property.floorNumber || "",
          totalFloors: property.totalFloors || "",
          area: property.area || "",

          parkingSpace: property.parkingSpace || false,

          virtualTour: property.virtualTour || "",
          ownerPhone: property.ownerPhone || "",

          assignedAgent:
            property.assignedAgent?._id || property.assignedAgent || "",
        });
        setImagePreview(property.images || []);
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      fetchProperty();
    }
  }, [id]);

  useEffect(() => {
    async function fetchAgents() {
      try {
        const response = await fetch("/api/agents");
        const data = await response.json();

        if (data.success) {
          setAgents(data.data);
        }
      } catch (error) {
        console.error("Failed to fetch agents:", error);
      }
    }

    fetchAgents();
  }, []);

  function handleChange(e) {
    const { name, value } = e.target;

    setFormData({
      ...formData,
      [name]: value,
    });
  }

  function handleImageChange(e) {
    const files = Array.from(e.target.files);

    setSelectedImages(files);

    const previews = files.map((file) => URL.createObjectURL(file));

    setImagePreview(previews);
  }

  if (loading) {
    return <LoadingSpinner message="Loading..." />;
  }

  async function handleUpdate(e) {
    e.preventDefault();

    if (updating) return;

    setUpdating(true);

    try {
      let imageUrls = imagePreview;

      if (selectedImages.length > 0) {
        const uploadData = new FormData();

        selectedImages.forEach((image) => {
          uploadData.append("images", image);
        });

        const uploadResponse = await fetch("/api/upload", {
          method: "POST",
          body: uploadData,
        });

        const uploadResult = await uploadResponse.json();

        if (!uploadResponse.ok || !uploadResult.success) {
          throw new Error(
            uploadResult.message || "Failed to upload property images.",
          );
        }

        imageUrls = uploadResult.images;
      }

      const response = await fetch(`/api/properties/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...formData,
          assignedAgent: formData.assignedAgent || null,
          images: imageUrls,
          location: {
            city: formData.city,
            subCity: formData.subCity,
            address: formData.address,
            latitude: formData.latitude ? Number(formData.latitude) : null,
            longitude: formData.longitude ? Number(formData.longitude) : null,
          },
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setToast({
          message: data.message || "Failed to update property.",
          type: "error",
        });
        return;
      }

      router.push(`/manager/properties/${id}`);
    } catch (error) {
      console.error("Update property error:", error);

      setToast({
        type: "error",
        message:
          error.message || "Something went wrong while updating property.",
      });
    } finally {
      setUpdating(false);
    }
  }

  return (
    <div className="add-property-page">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
      <BackLink href={`/manager/properties/${id}`} label="Back to Property" />
      <div className="page-title">
        <h1>Edit Property</h1>
        <p>Update property information</p>
      </div>

      <form className="property-form" onSubmit={handleUpdate}>
        <div className="form-section">
          <h2>Basic Information</h2>

          <label>Property Title</label>
          <input
            type="text"
            name="title"
            value={formData.title}
            onChange={handleChange}
            placeholder="Enter property title"
          />

          <label>Description</label>
          <textarea
            name="description"
            value={formData.description}
            onChange={handleChange}
            placeholder="Enter description"
          />

          <div className="form-row">
            <div>
              <label>Property Type</label>
              <CustomDropdown
                value={formData.propertyType}
                options={[
                  { value: "", label: "Select Type" },
                  { value: "apartment", label: "Apartment" },
                  { value: "villa", label: "Villa" },
                  { value: "commercial", label: "Commercial" },
                ]}
                placeholder="Select Type"
                onChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    propertyType: value,
                  }))
                }
              />
            </div>

            <div>
              <label>Status</label>
              <CustomDropdown
                value={formData.status}
                options={[
                  { value: "available", label: "Available" },
                  { value: "sold", label: "Sold" },
                  { value: "reserved", label: "Reserved" },
                ]}
                placeholder="Select Status"
                onChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    status: value,
                  }))
                }
              />
            </div>
          </div>

          <h2>Pricing</h2>

          <div className="form-row">
            <div>
              <label>Price</label>
              <input
                type="number"
                name="price"
                value={formData.price}
                onChange={handleChange}
                placeholder="Enter price"
              />
            </div>

            <div>
              <label>Currency</label>
              <CustomDropdown
                value={formData.currency}
                options={[
                  { value: "ETB", label: "ETB" },
                  { value: "USD", label: "USD" },
                ]}
                placeholder="Select Currency"
                onChange={(value) =>
                  setFormData((prev) => ({
                    ...prev,
                    currency: value,
                  }))
                }
              />
            </div>
          </div>

          <label>Payment Type</label>
          <CustomDropdown
            value={formData.paymentType}
            options={[
              { value: "full_payment", label: "Full Payment" },
              { value: "installment", label: "Installment" },
            ]}
            placeholder="Select Payment Type"
            onChange={(value) =>
              setFormData((prev) => ({
                ...prev,
                paymentType: value,
              }))
            }
          />

          <h2>Location</h2>

          <div className="form-row">
            <div>
              <label>Preferred Location</label>
              <input
                type="text"
                name="city"
                value={formData.city}
                onChange={handleChange}
                placeholder="e.g. Bole, Mexico, Saris"
              />
            </div>

            <div>
              <label>Sub City</label>
              <input
                type="text"
                name="subCity"
                value={formData.subCity}
                onChange={handleChange}
                placeholder="e.g. Yeka, Lideta, Arada"
              />
            </div>
          </div>

          <label>Address</label>
          <input
            type="text"
            name="address"
            value={formData.address}
            onChange={handleChange}
            placeholder="e.g. King George VI Street"
          />

          <div className="form-row">
            <div>
              <label>Latitude</label>
              <input
                type="number"
                step="any"
                name="latitude"
                value={formData.latitude}
                onChange={handleChange}
                placeholder="Example: 8.9806"
              />
            </div>

            <div>
              <label>Longitude</label>
              <input
                type="number"
                step="any"
                name="longitude"
                value={formData.longitude}
                onChange={handleChange}
                placeholder="Example: 38.7578"
              />
            </div>
          </div>

          <div className="property-location-picker-section">
            <label>Select Property Location on Map</label>

            <PropertyLocationPicker
              latitude={formData.latitude}
              longitude={formData.longitude}
              onLocationSelect={({ latitude, longitude }) => {
                setFormData((prev) => ({
                  ...prev,
                  latitude: latitude.toFixed(6),
                  longitude: longitude.toFixed(6),
                }));
              }}
            />

            <p className="location-helper-text">
              Click on the map to change the property's location.
            </p>
          </div>

          <h2>Property Details</h2>
          <div className="form-row">
            <div>
              <label>Bedrooms</label>
              <input
                type="number"
                name="bedrooms"
                value={formData.bedrooms}
                onChange={handleChange}
                placeholder="Number of bedrooms"
              />
            </div>

            <div>
              <label>Bathrooms</label>
              <input
                type="number"
                name="bathrooms"
                value={formData.bathrooms}
                onChange={handleChange}
                placeholder="Number of bathrooms"
              />
            </div>
          </div>

          <div className="form-row">
            <div>
              <label>Floor Number</label>
              <input
                type="number"
                name="floorNumber"
                value={formData.floorNumber}
                onChange={handleChange}
                placeholder="Floor number"
              />
            </div>

            <div>
              <label>Total Floors</label>
              <input
                type="number"
                name="totalFloors"
                value={formData.totalFloors}
                onChange={handleChange}
                placeholder="Total floors"
              />
            </div>
          </div>

          <div className="form-row">
            <div>
              <label>Net Area (m²)</label>
              <input
                type="number"
                name="area"
                value={formData.area}
                onChange={handleChange}
                placeholder="Net area"
              />
            </div>

            <div className="feature-checkbox-container">
              <div className="feature-checkbox">
                <input
                  type="checkbox"
                  name="parkingSpace"
                  checked={formData.parkingSpace}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      parkingSpace: e.target.checked,
                    })
                  }
                />

                <label>Parking Available</label>
              </div>
            </div>
          </div>

          <h2>Agent Assignment</h2>

          <label>Assigned Agent</label>

          <CustomDropdown
            value={formData.assignedAgent}
            options={[
              {
                value: "",
                label: "No Agent Assigned",
              },
              ...agents.map((agent) => ({
                value: agent._id,
                label: agent.name,
              })),
            ]}
            placeholder="Select Agent"
            onChange={(value) => {
              setFormData((prev) => ({
                ...prev,
                assignedAgent: value,
              }));
            }}
          />

          <div className="agent-assignment-info">
            {formData.assignedAgent ? (
              <p>Selected agent will be assigned when you save changes.</p>
            ) : (
              <p>No agent will be assigned to this property.</p>
            )}
          </div>

          <h2>Media</h2>

          <label>Property Images</label>

          <input
            type="file"
            multiple
            accept="image/*"
            onChange={handleImageChange}
          />

          <div className="image-preview">
            {imagePreview.map((image, index) => (
              <img key={index} src={image} alt={`Preview ${index + 1}`} />
            ))}
          </div>

          <label>Virtual Tour URL</label>
          <input
            type="text"
            name="virtualTour"
            value={formData.virtualTour}
            onChange={handleChange}
            placeholder="Video or 360 tour link"
          />

          <button type="submit" disabled={updating}>
            {updating ? "Updating..." : "Update Property"}
          </button>
        </div>
      </form>
    </div>
  );
}
