"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";

import ContractForm from "@/components/contracts/ContractForm";
import { updateContract } from "@/services/contractService";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import Toast from "@/components/common/Toast";
import Link from "next/link";

export default function EditContractPage() {
  const { id } = useParams();
  const router = useRouter();

  const [contract, setContract] = useState(null);
  const [toast, setToast] = useState(null);
  const [redirectUrl, setRedirectUrl] = useState("");

  function handleToastClose() {
    setToast(null);

    if (redirectUrl) {
      router.push(redirectUrl);
    }
  }

  useEffect(() => {
    async function loadContract() {
      try {
        const response = await fetch(`/api/contracts/${id}`);
        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(result.message || "Failed to load contract.");
        }

        const data = result.data;

        setContract({
          ...data,
          client: data.client?._id || null,
          lead: data.lead?._id || null,
          property: data.property?._id || "",
          propertyTitle: data.property?.title || "",
          startDate: data.startDate ? data.startDate.substring(0, 10) : "",
          contractDate: data.startDate ? data.startDate.substring(0, 10) : "",
        });
      } catch (error) {
        console.error("Load contract error:", error);

        setToast({
          message:
            error instanceof Error ? error.message : "Failed to load contract.",
          type: "error",
        });
      }
    }

    if (id) {
      loadContract();
    }
  }, [id]);

  async function handleUpdate(formData) {
    try {
      const response = await updateContract(id, formData);

      if (!response.success) {
        throw new Error(response.message || "Failed to update contract.");
      }

      setRedirectUrl("/manager/contracts");

      setToast({
        message: "Contract updated successfully.",
        type: "success",
      });
    } catch (error) {
      console.error("Update contract error:", error);

      setToast({
        message:
          error instanceof Error
            ? error.message
            : "Failed to update contract. Please try again.",
        type: "error",
      });
    }
  }

  if (!contract) {
    return (
      <>
        {toast && (
          <Toast
            message={toast.message}
            type={toast.type}
            onClose={handleToastClose}
          />
        )}
        <LoadingSpinner message="Loading contract..." />
      </>
    );
  }

  return (
    <div className="edit-contract-page">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={handleToastClose}
        />
      )}

      <Link href="/manager/contracts" className="back-link">
        ← Back to Contracts
      </Link>

      <h1>Edit Contract</h1>

      <ContractForm
        initialData={contract}
        onSubmit={handleUpdate}
        submitText="Update Contract"
      />
    </div>
  );
}
