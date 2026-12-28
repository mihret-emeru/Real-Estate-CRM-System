"use client";

import { useEffect, useState } from "react";
import Toast from "@/components/common/Toast";
import { useParams, useRouter } from "next/navigation";
import LeadForm from "@/components/leads/LeadForm";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import BackLink from "@/components/common/BackLink";
import Link from "next/link";

export default function EditLeadPage() {
  const { id } = useParams();
  const router = useRouter();

  const [lead, setLead] = useState(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState(null);
  const [redirectUrl, setRedirectUrl] = useState("");

  useEffect(() => {
    async function fetchLead() {
      try {
        const response = await fetch(`/api/leads/${id}`);
        const data = await response.json();

        if (data.success) {
          setLead(data.data);
        }
      } catch (error) {
        console.error(error);
      } finally {
        setLoading(false);
      }
    }

    if (id) {
      fetchLead();
    }
  }, [id]);

  function handleToastClose() {
    setToast(null);

    if (redirectUrl) {
      router.push(redirectUrl);
    }
  }

  async function handleUpdateLead(formData) {
    try {
      const response = await fetch(`/api/leads/${id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setToast({
          message: data.message || "Failed to update lead.",
          type: "error",
        });
        return;
      }

      setRedirectUrl(`/manager/leads/${id}`);

      setToast({
        message: "Lead information updated successfully.",
        type: "success",
      });
    } catch (error) {
      console.error("Update lead error:", error);

      setToast({
        message: "Something went wrong while updating the lead.",
        type: "error",
      });
    }
  }

  if (loading) return <LoadingSpinner message="Loading lead..." />;

  if (!lead) return <h2>Lead not found.</h2>;

  return (
    <div className="edit-lead-page">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={handleToastClose}
        />
      )}
      <div className="page-title">
        <BackLink href="/manager/leads" label="Back to Leads" />
        <h1>Edit Lead</h1>
        <p>Update lead information</p>
      </div>
      <div className="lead-form-card">
        <LeadForm
          initialData={lead}
          onSubmit={handleUpdateLead}
          submitText="Update Lead"
        />
      </div>
    </div>
  );
}
