"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import Toast from "@/components/common/Toast";
import LeadForm from "@/components/leads/LeadForm";
import BackLink from "@/components/common/BackLink";

export default function AgentAddLeadPage() {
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
      const response = await fetch("/api/agent/leads", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(formData),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to create lead.");
      }

      setRedirectUrl("/agent/leads");

      setToast({
        type: "success",
        message: "Lead created successfully.",
      });
    } catch (error) {
      console.error("Agent create lead error:", error);

      setToast({
        type: "error",
        message: error.message || "Something went wrong.",
      });
    }
  }

  return (
    <div className="agent-leads-page">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={handleToastClose}
        />
      )}

      <BackLink href="/agent/leads" label="Back to Leads" />

      <div className="agent-leads-header">
        <div>
          <span>CLIENT RELATIONSHIP MANAGEMENT</span>
          <h1>Create Manual Lead</h1>
          <p>
            Add potential clients from phone calls, office visits, or referrals.
          </p>
        </div>
      </div>

      <div className="lead-form-card">
        <LeadForm onSubmit={handleAddLead} submitText="Create Lead" />
      </div>
    </div>
  );
}
