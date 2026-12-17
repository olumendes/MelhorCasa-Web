import { createApp, optionsFromEnv } from "./app";
import { d1Adapter, type D1Like } from "./db";

export interface PagesEnv {
  DB?: D1Like;
  HOTMART_HOTTOK?: string;
  HOTMART_CHECKOUT_URL?: string;
  HOTMART_PRODUCT_ID?: string;
  ADMIN_EMAILS?: string;
  SEED_DEMO?: string;
}

let cached: { key: string; fetch: (request: Request) => Promise<Response> } | null = null;

export async function handlePagesRequest(context: { request: Request; env: PagesEnv }): Promise<Response> {
  if (!context.env?.DB) {
    return Response.json(
      { error: "Banco D1 não vinculado. Crie o banco e o binding DB antes de publicar." },
      { status: 500 },
    );
  }
  const options = optionsFromEnv(context.env);
  const key = JSON.stringify([options.seedDemo, options.hotmartCheckoutUrl, options.hotmartProductId, options.adminEmails, Boolean(options.hotmartHottok)]);
  if (!cached || cached.key !== key) {
    const app = createApp(d1Adapter(context.env.DB), options);
    cached = { key, fetch: (request) => Promise.resolve(app.fetch(request)) };
  }
  return cached.fetch(context.request);
}
