"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import ContractForm from "@/components/contracts/ContractForm";
import { uploadContractFile } from "@/services/uploadService";
import { createContract } from "@/services/contractService";
import BackLink from "@/components/common/BackLink";
import Toast from "@/components/common/Toast";
import "@/styles/upload-contract-page.css";
import { useSession } from "next-auth/react";

export default function UploadSignedContractPage() {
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

  async function handleUpload(formData) {
    try {
      if (!formData.contractFile) {
        setToast({
          message: "Please select a PDF file.",
          type: "error",
        });
        return;
      }

      if (!session?.user?.id) {
        setToast({
          message: "Manager session not found. Please log in again.",
          type: "error",
        });
        return;
      }

      // Upload PDF to Cloudinary
      const uploadResult = await uploadContractFile(formData.contractFile);

      if (!uploadResult.success) {
        throw new Error(
          uploadResult.message || "Failed to upload contract file.",
        );
      }

      // Create uploaded contract
      const contractData = {
        property: formData.property,
        manager: session.user.id,
        contractType: "uploaded",
        status: "signed",
        salePrice: formData.salePrice,
        downPayment: formData.downPayment,
        remainingBalance: formData.remainingBalance,
        installmentMonths: formData.installmentMonths,
        installmentAmount: formData.installmentAmount,
        paymentFrequency: formData.paymentFrequency,
        paymentSchedule: formData.paymentSchedule,

        document: {
          fileName: uploadResult.data.fileName,
          fileUrl: uploadResult.data.fileUrl,
          mimeType: uploadResult.data.mimeType,
          uploadedAt: new Date(),
        },

        terms: formData.terms,
        startDate: formData.contractDate,
      };

      if (formData.client) {
        contractData.client = formData.client;
      }

      if (formData.lead) {
        contractData.lead = formData.lead;
      }

      const response = await createContract(contractData);

      if (!response.success) {
        throw new Error(
          response.message || "Failed to create uploaded contract.",
        );
      }

      setRedirectUrl("/manager/contracts");

      setToast({
        message: "Signed contract uploaded successfully.",
        type: "success",
      });
    } catch (error) {
      console.error("Upload contract error:", error);

      setToast({
        message:
          error instanceof Error
            ? error.message
            : "Failed to upload signed contract. Please try again.",
        type: "error",
      });
    }
  }

  return (
    <div className="page-container">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={handleToastClose}
        />
      )}

      <BackLink href="/manager/contracts" label="Back to Contracts" />

      <h1>Upload Signed Contract</h1>

      <ContractForm
        mode="uploaded"
        submitText="Upload Contract"
        onSubmit={handleUpload}
      />
    </div>
  );
}
