"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Toast from "@/components/common/Toast";
import LeadForm from "@/components/leads/LeadForm";
import BackLink from "@/components/common/BackLink";

export default function AddLeadPage() {
  const router = useRouter();

  const [toast, setToast] = useState(null);
  const [redirectUrl, setRedirectUrl] = useState("");

  function handleToastClose() {
    setToast(null);

    if (redirectUrl) {
      router.push(redirectUrl);
    }
  }

  async function handleAddLead(formData) {
    try {
      const response = await fetch("/api/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        setToast({
          message: data.message || "Failed to create lead.",
          type: "error",
        });
        return;
      }

      setRedirectUrl("/manager/leads");

      setToast({
        message: "Lead created successfully.",
        type: "success",
      });
    } catch (error) {
      console.error("Create lead error:", error);

      setToast({
        message: "Something went wrong while creating the lead.",
        type: "error",
      });
    }
  }

  return (
    <div className="leads-page">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={handleToastClose}
        />
      )}

      <BackLink href="/manager/leads" label="Back to Leads" />

      <div className="page-title">
        <h1>Create Manual Lead</h1>
        <p>Add leads from phone calls, office visits, or referrals</p>
      </div>

      <div className="lead-form-card">
        <LeadForm onSubmit={handleAddLead} submitText="Create Lead" />
      </div>
    </div>
  );
}
