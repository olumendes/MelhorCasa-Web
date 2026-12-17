import { PLAN } from "@shared/plans";

export interface PublicConfig {
  productName: string;
  plan: typeof PLAN;
  checkoutUrl: string;
  trialDays: number;
  demo: null | {
    email: string;
    password: string;
    clientEmail: string;
    clientPassword: string;
  };
}

export async function loadConfig(): Promise<PublicConfig> {
  const response = await fetch("/api/config");
  if (!response.ok) {
    return { productName: "Melhor Casa", plan: PLAN, checkoutUrl: "", trialDays: PLAN.trialDays, demo: null };
  }
  return response.json();
}
