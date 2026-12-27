"use client";

import { FaEye, FaEdit, FaTrash, FaDownload, FaBan } from "react-icons/fa";

import ActionsDropdown from "@/components/common/ActionsDropdown";
import "@/styles/actions-dropdown.css";

export default function ContractActions({ contract, onDelete }) {
  async function handleCancel() {
    const confirmed = window.confirm(
      "Are you sure you want to cancel this contract?",
    );

    if (!confirmed) return;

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

      if (!data.success) {
        alert(data.message);
        return;
      }

      window.location.reload();
    } catch (error) {
      console.error(error);
      alert("Failed to cancel contract.");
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

  return <ActionsDropdown actions={actions} />;
}
