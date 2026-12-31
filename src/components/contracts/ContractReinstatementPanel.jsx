"use client";

import { useState } from "react";
import { FaPlus, FaTrash, FaUndo } from "react-icons/fa";
import Toast from "@/components/common/Toast";
import ConfirmToast from "@/components/common/ConfirmToast";
import "@/styles/contract-reinstatement.css";

function getToday() {
  return new Date().toISOString().split("T")[0];
}

export default function ContractReinstatementPanel({ contract }) {
  const [remainingBalance, setRemainingBalance] = useState(
    String(contract.remainingBalance || ""),
  );
  const [reason, setReason] = useState("");
  const [installments, setInstallments] = useState([
    {
      installmentNumber: 1,
      dueDate: getToday(),
      amount: String(contract.remainingBalance || ""),
    },
  ]);
  const [confirmation, setConfirmation] = useState(null);
  const [toast, setToast] = useState(null);

  if (contract.status !== "cancelled") return null;

  const currency = contract.currency || "ETB";

  function updateInstallment(index, field, value) {
    setInstallments((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    );
  }

  function addInstallment() {
    setInstallments((current) => [
      ...current,
      {
        installmentNumber: current.length + 1,
        dueDate: getToday(),
        amount: "",
      },
    ]);
  }

  function removeInstallment(index) {
    setInstallments((current) =>
      current
        .filter((_, i) => i !== index)
        .map((item, i) => ({ ...item, installmentNumber: i + 1 })),
    );
  }

  const scheduleTotal = installments.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0,
  );

  function requestReinstatement() {
    const balance = Number(remainingBalance);

    if (!Number.isFinite(balance) || balance < 0) {
      setToast({ type: "error", message: "Enter a valid remaining balance." });
      return;
    }

    if (balance > 0 && installments.length === 0) {
      setToast({ type: "error", message: "Add at least one installment." });
      return;
    }

    if (Math.abs(scheduleTotal - balance) > 0.01) {
      setToast({
        type: "error",
        message: "Installment total must equal the remaining balance.",
      });
      return;
    }

    if (
      installments.some(
        (item) =>
          !item.dueDate ||
          !Number.isFinite(Number(item.amount)) ||
          Number(item.amount) <= 0,
      )
    ) {
      setToast({
        type: "error",
        message: "Enter a valid due date and amount for every installment.",
      });
      return;
    }

    if (!reason.trim()) {
      setToast({
        type: "error",
        message: "Enter the negotiation reason.",
      });
      return;
    }

    setConfirmation({
      title: "Reinstate this contract?",
      message:
        "The old unpaid installments will be superseded, their penalties waived, and a new payment schedule created. Previously paid records will remain in the history.",
      confirmText: "Yes, reinstate contract",
      variant: "warning",
      onConfirm: performReinstatement,
    });
  }

  async function performReinstatement() {
    try {
      const response = await fetch(`/api/contracts/${contract._id}/reinstate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          remainingBalance: Number(remainingBalance),
          paymentSchedule: installments.map((item, index) => ({
            installmentNumber: index + 1,
            dueDate: item.dueDate,
            amount: Number(item.amount),
          })),
          reason: reason.trim(),
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.message || "Failed to reinstate contract.");
      }

      setToast({
        type: "success",
        message: "Contract reinstated successfully.",
      });

      window.location.reload();
      return true;
    } catch (error) {
      setToast({
        type: "error",
        message: error.message || "Failed to reinstate contract.",
      });
      return false;
    }
  }

  return (
    <section className="contract-reinstatement">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      <div className="contract-reinstatement-header">
        <div>
          <h2>Reinstate Cancelled Contract</h2>
          <p>Set the newly negotiated payment terms.</p>
        </div>
        <FaUndo />
      </div>

      <div className="reinstatement-field">
        <label>Negotiated Remaining Balance ({currency})</label>
        <input
          type="number"
          min="0"
          step="0.01"
          value={remainingBalance}
          onChange={(e) => setRemainingBalance(e.target.value)}
        />
      </div>

      <div className="reinstatement-schedule-header">
        <h3>New Payment Schedule</h3>
        <button type="button" onClick={addInstallment}>
          <FaPlus /> Add installment
        </button>
      </div>

      {installments.map((item, index) => (
        <div className="reinstatement-installment" key={index}>
          <strong>Installment {index + 1}</strong>

          <div className="reinstatement-fields">
            <div className="reinstatement-field">
              <label>Due date</label>
              <input
                type="date"
                value={item.dueDate}
                onChange={(e) =>
                  updateInstallment(index, "dueDate", e.target.value)
                }
                required
              />
            </div>

            <div className="reinstatement-field">
              <label>Amount ({currency})</label>
              <input
                type="number"
                min="0.01"
                step="0.01"
                value={item.amount}
                onChange={(e) =>
                  updateInstallment(index, "amount", e.target.value)
                }
                required
              />
            </div>
          </div>

          {installments.length > 1 && (
            <button
              type="button"
              className="reinstatement-remove"
              onClick={() => removeInstallment(index)}
            >
              <FaTrash /> Remove
            </button>
          )}
        </div>
      ))}

      <div className="reinstatement-total">
        <span>Installment total</span>
        <strong>
          {scheduleTotal.toLocaleString("en-US", {
            maximumFractionDigits: 2,
          })}{" "}
          {currency}
        </strong>
      </div>

      <div className="reinstatement-field">
        <label>Negotiation reason</label>
        <textarea
          rows="3"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Explain the agreed payment terms..."
        />
      </div>

      <button
        type="button"
        className="reinstatement-submit"
        onClick={requestReinstatement}
      >
        <FaUndo /> Reinstate Contract
      </button>

      {confirmation && (
        <ConfirmToast {...confirmation} onClose={() => setConfirmation(null)} />
      )}
    </section>
  );
}
