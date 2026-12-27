import Contract from "@/models/Contract";

export default async function generateContractNumber() {
  const year = new Date().getFullYear();

  // Find the latest contract number for the current year.
  const latestContract = await Contract.findOne({
    contractNumber: {
      $regex: `^CTR-${year}-\\d+$`,
    },
  })
    .sort({ contractNumber: -1 })
    .select("contractNumber")
    .lean();

  let sequence = 1;

  if (latestContract?.contractNumber) {
    const lastSequence = Number(
      latestContract.contractNumber.split("-").at(-1),
    );

    sequence = lastSequence + 1;
  }

  return `CTR-${year}-${String(sequence).padStart(4, "0")}`;
}
