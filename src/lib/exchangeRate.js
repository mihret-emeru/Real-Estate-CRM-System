import connectDB from "@/lib/mongodb";
import SystemConfiguration from "@/models/SystemConfiguration";

const EXCHANGE_RATE_API =
  "https://api.frankfurter.dev/v2/providers/nbe/rates?base=USD&quotes=ETB";

const CACHE_DURATION = 24 * 60 * 60 * 1000;

export async function getUsdToEtbRate(forceRefresh = false) {
  await connectDB();

  let config = await SystemConfiguration.findOne();

  if (!config) {
    config = await SystemConfiguration.create({});
  }

  const cachedRate = config.exchangeRate?.usdToEtb;
  const cachedUpdatedAt = config.exchangeRate?.updatedAt;

  const cacheIsFresh =
    cachedRate > 0 &&
    cachedUpdatedAt &&
    Date.now() - new Date(cachedUpdatedAt).getTime() < CACHE_DURATION;

  // Return the cached rate if it is still fresh.
  if (cacheIsFresh && !forceRefresh) {
    return {
      rate: cachedRate,
      rateDate: config.exchangeRate.rateDate,
      updatedAt: cachedUpdatedAt,
      source: config.exchangeRate.source,
      cached: true,
    };
  }

  try {
    const response = await fetch(EXCHANGE_RATE_API, {
      cache: "no-store",
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      throw new Error(`Exchange rate API returned status ${response.status}`);
    }

    const rates = await response.json();

    const usdToEtb = rates.find(
      (item) => item.base === "USD" && item.quote === "ETB",
    );

    if (
      !usdToEtb ||
      typeof usdToEtb.rate !== "number" ||
      !Number.isFinite(usdToEtb.rate) ||
      usdToEtb.rate <= 0
    ) {
      throw new Error("A valid USD-to-ETB rate was not returned.");
    }

    const rateDate = new Date(`${usdToEtb.date}T00:00:00.000Z`);
    const updatedAt = new Date();

    config.exchangeRate = {
      usdToEtb: usdToEtb.rate,
      rateDate,
      updatedAt,
      source: "Frankfurter - NBE",
    };

    await config.save();

    return {
      rate: usdToEtb.rate,
      rateDate,
      updatedAt,
      source: "Frankfurter - NBE",
      cached: false,
    };
  } catch (error) {
    console.error("Exchange rate update failed:", error);

    // Use the previous saved rate if the API is unavailable.
    if (cachedRate > 0) {
      return {
        rate: cachedRate,
        rateDate: config.exchangeRate.rateDate,
        updatedAt: cachedUpdatedAt,
        source: config.exchangeRate.source,
        cached: true,
        warning: "Using the previously saved exchange rate.",
      };
    }

    throw new Error("Unable to retrieve the USD-to-ETB exchange rate.");
  }
}
