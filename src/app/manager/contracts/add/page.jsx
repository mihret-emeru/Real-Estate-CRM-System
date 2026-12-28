"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

import ContractForm from "@/components/contracts/ContractForm";
import { createContract } from "@/services/contractService";
import BackLink from "@/components/common/BackLink";
import Toast from "@/components/common/Toast";
import "@/styles/add-contract-page.css";

export default function AddContractPage() {
  const router = useRouter();
  const { data: session } = useSession();

  const [toast, setToast] = useState(null);
  const [redirectUrl, setRedirectUrl] = useState("");

  function handleToastClose() {
    setToast(null);

    if (redirectUrl) {
      router.push(redirectUrl);
    }
  }

  async function handleCreateContract(formData) {
    try {
      const response = await createContract({
        ...formData,
        manager: session?.user?.id,
      });

      if (!response.success) {
        throw new Error(response.message || "Failed to create contract.");
      }

      setRedirectUrl("/manager/contracts");

      setToast({
        message: "Contract created successfully.",
        type: "success",
      });
    } catch (error) {
      console.error("Create contract error:", error);

      setToast({
        message:
          error instanceof Error
            ? error.message
            : "Failed to create contract. Please try again.",
        type: "error",
      });
    }
  }

  return (
    <div className="add-contract-page">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={handleToastClose}
        />
      )}

      <BackLink href="/manager/contracts" label="Back to Contracts" />

      <div className="page-title">
        <h1>Create Contract</h1>
        <p>Create a new property sale contract</p>
      </div>

      <div className="contract-form-card">
        <ContractForm
          onSubmit={handleCreateContract}
          submitText="Create Contract"
        />
      </div>
    </div>
  );
}
