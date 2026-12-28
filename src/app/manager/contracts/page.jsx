"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import "@/styles/contracts-page.css";

import { getContracts, deleteContract } from "@/services/contractService";

import ContractSummaryCards from "@/components/contracts/ContractSummaryCards";
import ContractTable from "@/components/contracts/ContractTable";
import ConfirmToast from "@/components/common/ConfirmToast";
import Toast from "@/components/common/Toast";

export default function ContractsPage() {
  const [contracts, setContracts] = useState([]);
  const [confirmation, setConfirmation] = useState(null);
  const [toast, setToast] = useState(null);

  async function loadContracts() {
    const data = await getContracts();

    if (data.success) {
      setContracts(data.data);
    }
  }

  useEffect(() => {
    loadContracts();
  }, []);

  // 👇 ADD IT HERE
  function handleDelete(id) {
    setConfirmation({
      title: "Delete contract?",
      message:
        "Are you sure you want to permanently delete this contract? This action cannot be undone.",
      confirmText: "Yes, delete contract",
      variant: "warning",
      onConfirm: () => performDelete(id),
    });
  }

  async function performDelete(id) {
    try {
      const result = await deleteContract(id);

      if (!result.success) {
        throw new Error(result.message || "Failed to delete contract.");
      }

      await loadContracts();

      setToast({
        type: "success",
        message: "Contract deleted successfully.",
      });

      return true;
    } catch (error) {
      console.error("Delete contract error:", error);

      setToast({
        type: "error",
        message: error.message || "Failed to delete contract.",
      });

      return false;
    }
  }

  return (
    <div className="contracts-page">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {confirmation && (
        <ConfirmToast {...confirmation} onClose={() => setConfirmation(null)} />
      )}
      <div className="page-title">
        <div>
          <h1>Contracts</h1>

          <p>Manage property sale contracts</p>
        </div>

        <div className="page-actions">
          <Link href="/manager/contracts/add">
            <button className="primary-btn">+ Create Contract</button>
          </Link>

          <Link href="/manager/contracts/upload">
            <button className="secondary-btn">+ Upload Signed Contract</button>
          </Link>
        </div>
      </div>

      <ContractSummaryCards contracts={contracts} />

      <ContractTable contracts={contracts} onDelete={handleDelete} />
    </div>
  );
}
