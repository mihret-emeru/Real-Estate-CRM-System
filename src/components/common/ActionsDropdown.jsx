"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { FaEllipsisV } from "react-icons/fa";

export default function ActionsDropdown({ actions = [] }) {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    function handleOutsideClick(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }

    function handleEscape(event) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }

    document.addEventListener("mousedown", handleOutsideClick);
    document.addEventListener("keydown", handleEscape);

    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  function handleAction(action) {
    setIsOpen(false);
    action.onClick?.();
  }

  return (
    <div className="actions-dropdown" ref={dropdownRef}>
      <button
        type="button"
        className="actions-dropdown-trigger"
        onClick={() => setIsOpen((previous) => !previous)}
        aria-label="Open actions"
        aria-expanded={isOpen}
      >
        <FaEllipsisV />
      </button>

      {isOpen && (
        <div className="actions-dropdown-menu">
          {actions.map((action) => {
            const Icon = action.icon;

            if (action.href) {
              return (
                <Link
                  key={action.label}
                  href={action.href}
                  className="actions-dropdown-item"
                  onClick={() => setIsOpen(false)}
                >
                  {Icon && <Icon />}
                  <span>{action.label}</span>
                </Link>
              );
            }

            return (
              <button
                key={action.label}
                type="button"
                className="actions-dropdown-item"
                onClick={() => handleAction(action)}
              >
                {Icon && <Icon />}
                <span>{action.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
