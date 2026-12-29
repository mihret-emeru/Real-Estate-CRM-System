"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FaBell, FaPalette, FaUser } from "react-icons/fa";
import BackLink from "@/components/common/BackLink";
import CustomDropdown from "@/components/common/CustomDropdown";
import "@/styles/settings.css";

const DEFAULT_SETTINGS = {
  theme: "light",
  emailNotifications: true,
  inAppNotifications: true,
};

export default function SettingsPage() {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [messageType, setMessageType] = useState("success");

  useEffect(() => {
    const loadSettings = async () => {
      try {
        const savedSettings = localStorage.getItem("crm-settings");

        if (savedSettings) {
          const parsedSettings = JSON.parse(savedSettings);

          setSettings((previous) => ({
            ...previous,
            theme: parsedSettings.theme || "light",
          }));
        }

        const response = await fetch("/api/profile/notification-preferences");

        const result = await response.json();

        if (!response.ok || !result.success) {
          throw new Error(
            result.message || "Failed to load notification preferences.",
          );
        }

        setSettings((previous) => ({
          ...previous,
          emailNotifications: result.data.email,
          inAppNotifications: result.data.inApp,
        }));
      } catch (error) {
        console.error("Failed to load settings:", error);
        setMessage(error.message || "Failed to load settings.");
        setMessageType("error");
      } finally {
        setIsLoaded(true);
      }
    };

    loadSettings();
  }, []);

  useEffect(() => {
    if (!isLoaded) return;

    document.documentElement.setAttribute("data-theme", settings.theme);
  }, [settings.theme, isLoaded]);

  const updateSetting = (key, value) => {
    setSettings((previous) => ({
      ...previous,
      [key]: value,
    }));

    setMessage("");
  };

  const handleSave = async () => {
    if (isSaving) return;

    setIsSaving(true);
    setMessage("");

    try {
      // Save appearance preference locally.
      localStorage.setItem(
        "crm-settings",
        JSON.stringify({ theme: settings.theme }),
      );

      // Save notification preferences in MongoDB.
      const response = await fetch("/api/profile/notification-preferences", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: settings.emailNotifications,
          inApp: settings.inAppNotifications,
        }),
      });

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(
          result.message || "Failed to save notification preferences.",
        );
      }

      setMessage("Settings saved successfully!");
      setMessageType("success");
    } catch (error) {
      console.error("Failed to save settings:", error);
      setMessage(error.message || "Unable to save settings.");
      setMessageType("error");
    } finally {
      setIsSaving(false);
    }
  };

  if (!isLoaded) {
    return (
      <main className="settings-page">
        <p>Loading settings...</p>
      </main>
    );
  }

  return (
    <main className="settings-page">
      <header className="settings-header">
        <BackLink href="/profile" label="Back to Profile" />

        <h1>Settings</h1>
        <p>Customize your Real Estate CRM experience.</p>
      </header>

      {message && (
        <div
          className={
            messageType === "error" ? "settings-error" : "settings-success"
          }
          role="status"
          aria-live="polite"
        >
          {message}
        </div>
      )}

      <section className="settings-card">
        <div className="settings-section-heading">
          <FaPalette />
          <div>
            <h2>Appearance</h2>
            <p>Choose your preferred dashboard appearance.</p>
          </div>
        </div>

        <div className="settings-field">
          <label htmlFor="theme">Dashboard theme</label>
          <CustomDropdown
            value={settings.theme}
            options={[
              { value: "light", label: "Light mode" },
              { value: "dark", label: "Partial Dark mode" },
            ]}
            placeholder="Select Theme"
            onChange={(value) => updateSetting("theme", value)}
          />
        </div>
      </section>

      <section className="settings-card">
        <div className="settings-section-heading">
          <FaBell />
          <div>
            <h2>Notifications</h2>
            <p>Choose your notification preferences.</p>
          </div>
        </div>

        <label className="settings-toggle">
          <span>
            <strong>Email notifications</strong>
            <small>Enable or disable email notification preferences.</small>
          </span>
          <input
            type="checkbox"
            checked={settings.emailNotifications}
            onChange={(event) =>
              updateSetting("emailNotifications", event.target.checked)
            }
          />
        </label>

        <label className="settings-toggle">
          <span>
            <strong>In-app notifications</strong>
            <small>Enable or disable in-app notification preferences.</small>
          </span>
          <input
            type="checkbox"
            checked={settings.inAppNotifications}
            onChange={(event) =>
              updateSetting("inAppNotifications", event.target.checked)
            }
          />
        </label>
      </section>

      <section className="settings-card">
        <div className="settings-section-heading">
          <FaUser />
          <div>
            <h2>Account Preferences</h2>
            <p>Manage your personal account information.</p>
          </div>
        </div>

        <Link href="/profile" className="settings-profile-link">
          Manage My Profile
        </Link>
      </section>

      <div className="settings-actions">
        <button type="button" onClick={handleSave} disabled={isSaving}>
          {isSaving ? "Saving..." : "Save Settings"}
        </button>
      </div>
    </main>
  );
}
