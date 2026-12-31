"use client";

import InfoCard from "@/components/common/InfoCard";
import PaymentScheduleTable from "./PaymentScheduleTable";
import ContractDocument from "./ContractDocument";
import ContractReinstatementPanel from "./ContractReinstatementPanel";
import "@/styles/contract-details.css";

export default function ContractDetails({ contract, setContract }) {
  // Use the contract currency, falling back to the property's currency.
  const currency = contract.currency || contract.property?.currency || "ETB";

  const formatAmount = (amount) =>
    `${Number(amount || 0).toLocaleString("en-US", {
      maximumFractionDigits: 2,
    })} ${currency}`;

  return (
    <div className="contract-details">
      <h1>Contract Details</h1>

      <InfoCard title="Customer Information">
        {contract.client ? (
          <>
            <p>
              <strong>Type:</strong> Registered Client
            </p>

            <p>
              <strong>Name:</strong> {contract.client.name}
            </p>

            <p>
              <strong>Email:</strong> {contract.client.email}
            </p>

            <p>
              <strong>Phone:</strong> {contract.client.phone || "-"}
            </p>
          </>
        ) : contract.lead ? (
          <>
            <p>
              <strong>Type:</strong> Qualified Lead
            </p>

            <p>
              <strong>Name:</strong> {contract.lead.fullName}
            </p>

            <p>
              <strong>Email:</strong> {contract.lead.email}
            </p>

            <p>
              <strong>Phone:</strong> {contract.lead.phone || "-"}
            </p>
          </>
        ) : (
          <p>
            <strong>Customer:</strong> -
          </p>
        )}
      </InfoCard>

      <InfoCard title="Property Information">
        <p>
          <strong>Title:</strong> {contract.property?.title}
        </p>

        <p>
          <strong>Price:</strong> {formatAmount(contract.property?.price)}
        </p>
      </InfoCard>

      <InfoCard title="Financial Summary">
        <p>
          <strong>Sale Price:</strong> {formatAmount(contract.salePrice)}
        </p>

        <p>
          <strong>Down Payment:</strong> {formatAmount(contract.downPayment)}
        </p>

        <p>
          <strong>Remaining Balance:</strong>{" "}
          {formatAmount(contract.remainingBalance)}
        </p>

        <p>
          <strong>Installment Months:</strong> {contract.installmentMonths}
        </p>

        <p>
          <strong>Payment Frequency:</strong> {contract.paymentFrequency}
        </p>

        <p>
          <strong>Status:</strong> {contract.status}
        </p>
      </InfoCard>

      <PaymentScheduleTable
        schedule={contract.paymentSchedule}
        currency={currency}
      />
      <ContractReinstatementPanel contract={contract} />
      {/* Handles both generated & uploaded */}
      <ContractDocument contract={contract} onUpdate={setContract} />
    </div>
  );
}
