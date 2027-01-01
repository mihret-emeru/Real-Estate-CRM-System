import dbConnect from "@/lib/mongodb";
import SystemConfiguration from "@/models/SystemConfiguration";

export const defaultPropertySettings = {
  propertyManagementEnabled: true,
  allowNewListings: true,
  requireImages: true,
  defaultStatus: "available",
  defaultCurrency: "ETB",
  defaultPropertyType: "apartment",
};

export async function getPropertySettings() {
  await dbConnect();

  const configuration = await SystemConfiguration.findOne()
    .select("properties")
    .lean();

  return {
    ...defaultPropertySettings,
    ...(configuration?.properties || {}),
  };
}
