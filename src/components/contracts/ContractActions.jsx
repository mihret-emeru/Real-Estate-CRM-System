"use client";

import { useState } from "react";
import { FaEye, FaEdit, FaTrash, FaDownload, FaBan } from "react-icons/fa";
import ConfirmToast from "@/components/common/ConfirmToast";
import Toast from "@/components/common/Toast";

import ActionsDropdown from "@/components/common/ActionsDropdown";
import "@/styles/actions-dropdown.css";

export default function ContractActions({ contract, onDelete }) {
  const [confirmation, setConfirmation] = useState(null);
  const [toast, setToast] = useState(null);

  function handleCancel() {
    setConfirmation({
      title: "Cancel contract?",
      message: `Are you sure you want to cancel contract ${
        contract.contractNumber || ""
      }? This action will mark the contract as cancelled.`,
      confirmText: "Yes, cancel contract",
      variant: "warning",
      onConfirm: performCancel,
    });
  }

  async function performCancel() {
    try {
      const response = await fetch(`/api/contracts/${contract._id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          status: "cancelled",
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || "Failed to cancel contract.");
      }

      window.location.reload();
      return true;
    } catch (error) {
      console.error("Cancel contract error:", error);

      setToast({
        type: "error",
        message: error.message || "Failed to cancel contract.",
      });

      return false;
    }
  }

  const actions = [
    {
      label: "View",
      icon: FaEye,
      href: `/manager/contracts/${contract._id}`,
    },
  ];

  // Generated contract actions
  if (contract.contractType === "generated") {
    actions.push({
      label: "Edit",
      icon: FaEdit,
      href: `/manager/contracts/${contract._id}/edit`,
    });
  }

  // Uploaded contract actions
  if (contract.contractType === "uploaded" && contract.document?.fileUrl) {
    actions.push({
      label: "Download",
      icon: FaDownload,
      href: `/api/contracts/${contract._id}/uploaded-download`,
    });
  }

  // Cancel action for eligible contracts
  if (contract.status !== "cancelled" && contract.status !== "completed") {
    actions.push({
      label: "Cancel",
      icon: FaBan,
      onClick: handleCancel,
    });
  }

  // Delete action
  actions.push({
    label: "Delete",
    icon: FaTrash,
    onClick: () => onDelete?.(contract._id),
  });

  return (
    <>
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
      <ActionsDropdown actions={actions} />

      {confirmation && (
        <ConfirmToast {...confirmation} onClose={() => setConfirmation(null)} />
      )}
    </>
  );
}
