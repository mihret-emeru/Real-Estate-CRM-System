"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";

import { getContract } from "@/services/contractService";
import ContractDetails from "@/components/contracts/ContractDetails";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import BackLink from "@/components/common/BackLink";

export default function ContractPage() {
  const params = useParams();

  const [contract, setContract] = useState(null);

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadContract() {
      const response = await getContract(params.id);

      if (response.success) {
        setContract(response.data);
      }

      setLoading(false);
    }

    if (params?.id) {
      loadContract();
    }
  }, [params]);

  if (loading) {
    return <LoadingSpinner message="Loading contract..." />;
  }

  if (!contract) {
    return <p>Contract not found.</p>;
  }

  return (
    <div className="contract-details-page">
      <BackLink href="/manager/contracts" label="Back to Contracts" />

      <ContractDetails contract={contract} setContract={setContract} />
    </div>
  );
}
