"use client";

import { FaEye, FaEdit, FaComments } from "react-icons/fa";

import ActionsDropdown from "@/components/common/ActionsDropdown";

import "@/styles/actions-dropdown.css";

export default function AgentLeadActions({ leadId }) {
  return (
    <ActionsDropdown
      actions={[
        {
          label: "View",
          icon: FaEye,
          href: `/agent/leads/${leadId}`,
        },
        {
          label: "Edit",
          icon: FaEdit,
          href: `/agent/leads/${leadId}/edit`,
        },
        {
          label: "Message",
          icon: FaComments,
          href: `/agent/leads/${leadId}/message`,
        },
      ]}
    />
  );
}
