"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { FaArrowLeft, FaFilePdf } from "react-icons/fa";
import BackLink from "@/components/common/BackLink";
import LoadingSpinner from "@/components/common/LoadingSpinner";

import PDFViewer from "@/components/contracts/PDFViewer";
import "@/styles/signed-contract-view.css";

export default function ContractDocumentPage() {
  const { id } = useParams();
  const [contract, setContract] = useState(null);

  useEffect(() => {
    async function loadContract() {
      try {
        const response = await fetch(`/api/contracts/${id}`);
        const result = await response.json();

        if (result.success) {
          setContract(result.data);
        }
      } catch (error) {
        console.error("Failed to load contract:", error);
      }
    }

    loadContract();
  }, [id]);

  if (!contract) {
    return <LoadingSpinner message="Loading contract..." />;
  }

  return (
    <div className="signed-contract-page">
      <div className="signed-contract-header">
        <BackLink
          href={`/manager/contracts/${id}`}
          label="Back to Contract Details"
        />

        <div className="signed-contract-heading">
          <div className="signed-contract-icon">
            <FaFilePdf />
          </div>

          <div>
            <h1>Signed Contract</h1>
            <p>View and review the uploaded contract document.</p>
          </div>
        </div>

        <div className="signed-contract-info">
          <div>
            <span>Contract Number</span>
            <strong>{contract.contractNumber}</strong>
          </div>

          <div>
            <span>Document Name</span>
            <strong>{contract.document?.fileName || "Contract PDF"}</strong>
          </div>

          <div>
            <span>Status</span>
            <strong className="signed-contract-status">
              {contract.status}
            </strong>
          </div>
        </div>
      </div>

      <div className="signed-contract-content">
        <PDFViewer fileUrl={contract.document.fileUrl} />
      </div>
    </div>
  );
}
