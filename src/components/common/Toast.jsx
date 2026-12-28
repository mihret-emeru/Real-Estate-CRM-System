"use client";

import { useEffect } from "react";
import { FaCheckCircle, FaExclamationCircle, FaTimes } from "react-icons/fa";

import "@/styles/toast.css";

export default function Toast({
  message,
  type = "success",
  onClose,
  duration = 4000,
}) {
  useEffect(() => {
    if (!duration) return;

    const timer = setTimeout(() => {
      onClose?.();
    }, duration);

    return () => clearTimeout(timer);
  }, [duration, onClose]);

  if (!message) return null;

  const isSuccess = type === "success";

  return (
    <div
      className={`app-toast app-toast-${type}`}
      role={isSuccess ? "status" : "alert"}
    >
      <div className="app-toast-icon">
        {isSuccess ? <FaCheckCircle /> : <FaExclamationCircle />}
      </div>

      <div className="app-toast-content">
        <strong>{isSuccess ? "Success" : "Something went wrong"}</strong>

        <p>{message}</p>
      </div>

      <button
        type="button"
        className="app-toast-close"
        onClick={onClose}
        aria-label="Close notification"
      >
        <FaTimes />
      </button>
    </div>
  );
}
