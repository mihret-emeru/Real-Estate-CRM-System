"use client";

import { useState } from "react";
import {
  FaExclamationCircle,
  FaCheckCircle,
  FaTimes,
  FaSpinner,
} from "react-icons/fa";
import "@/styles/confirm-toast.css";

export default function ConfirmToast({
  title = "Are you sure?",
  message,
  confirmText = "Confirm",
  cancelText = "Cancel",
  variant = "warning",
  onConfirm,
  onClose,
}) {
  const [isProcessing, setIsProcessing] = useState(false);

  async function handleConfirm() {
    if (isProcessing) return;

    try {
      setIsProcessing(true);

      const result = await onConfirm?.();

      // Keep the confirmation visible if the action fails.
      if (result === false) return;

      onClose?.();
    } catch (error) {
      console.error("Confirmation action failed:", error);
    } finally {
      setIsProcessing(false);
    }
  }

  const isSuccess = variant === "success";

  return (
    <div
      className={`confirm-toast confirm-toast-${variant}`}
      role="alertdialog"
      aria-modal="false"
      aria-labelledby="confirm-toast-title"
      aria-describedby="confirm-toast-message"
    >
      <div className="confirm-toast-icon">
        {isSuccess ? <FaCheckCircle /> : <FaExclamationCircle />}
      </div>

      <div className="confirm-toast-content">
        <h3 id="confirm-toast-title">{title}</h3>

        <p id="confirm-toast-message">{message}</p>

        <div className="confirm-toast-actions">
          <button
            type="button"
            className="confirm-toast-cancel"
            onClick={onClose}
            disabled={isProcessing}
          >
            {cancelText}
          </button>

          <button
            type="button"
            className="confirm-toast-confirm"
            onClick={handleConfirm}
            disabled={isProcessing}
          >
            {isProcessing ? (
              <>
                <FaSpinner className="confirm-toast-spinner" />
                Processing...
              </>
            ) : (
              confirmText
            )}
          </button>
        </div>
      </div>

      <button
        type="button"
        className="confirm-toast-close"
        onClick={onClose}
        disabled={isProcessing}
        aria-label="Close confirmation"
      >
        <FaTimes />
      </button>
    </div>
  );
}
