/** Usage limits per plan. Paid plans are not purchasable until a payment provider is connected. */
export const PLANS = {
  free: { name: "Free", codes: 50, storageBytes: 100 * 1024 * 1024 },
  pro: { name: "Pro", codes: 500, storageBytes: 5 * 1024 ** 3 },
  business: { name: "Business", codes: 5000, storageBytes: 50 * 1024 ** 3 },
  enterprise: { name: "Enterprise", codes: 100_000, storageBytes: 500 * 1024 ** 3 },
};

export const planFor = (id: string) => PLANS[id as keyof typeof PLANS] ?? PLANS.free;
