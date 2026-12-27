"use client";

import { FaEye, FaEdit, FaTrash } from "react-icons/fa";

import ActionsDropdown from "@/components/common/ActionsDropdown";

import "@/styles/actions-dropdown.css";

export default function LeadActions({ leadId, onDelete }) {
  return (
    <ActionsDropdown
      actions={[
        {
          label: "View",
          icon: FaEye,
          href: `/manager/leads/${leadId}`,
        },
        {
          label: "Edit",
          icon: FaEdit,
          href: `/manager/leads/${leadId}/edit`,
        },
        {
          label: "Delete",
          icon: FaTrash,
          onClick: () => onDelete?.(leadId),
        },
      ]}
    />
  );
}
