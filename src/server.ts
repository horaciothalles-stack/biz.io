import "./lib/error-capture";
import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";
import { createClient } from "@supabase/supabase-js";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => ((m as { default?: ServerEntry }).default ?? (m as unknown as ServerEntry)),
    );
  }
  return serverEntryPromise;
}

function brandedErrorResponse(): Response {
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isCatastrophicSsrErrorBody(body: string, responseStatus: number): boolean {
  let payload: unknown;
  try { payload = JSON.parse(body); } catch { return false; }
  if (!payload || Array.isArray(payload) || typeof payload !== "object") return false;
  const fields = payload as Record<string, unknown>;
  const expectedKeys = new Set(["message", "status", "unhandled"]);
  if (!Object.keys(fields).every((key) => expectedKeys.has(key))) return false;
  return (
    fields.unhandled === true &&
    fields.message === "HTTPError" &&
    (fields.status === undefined || fields.status === responseStatus)
  );
}

async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;
  const body = await response.clone().text();
  if (!isCatastrophicSsrErrorBody(body, response.status)) return response;
  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return brandedErrorResponse();
}

const PLAN_MAP: Record<string, "essencial" | "pro"> = {
  "215050b3-7f26-4ec4-ac6a-dfc6d67ee69c": "essencial",
  "3abdc06e-e7b6-492d-a862-ff028cfd987e": "pro",
};

async function handleWebhook(request: Request, env: Record<string, string>): Promise<Response> {
  try {
    const body = await request.json() as Record<string, unknown>;
    const event = body.event as string;

    const isApproved = event === "payment.approved" || event === "subscription.activated";
    const isCanceled = event === "subscription.canceled" || event === "subscription.expired" || event === "charge.chargeback" || event === "charge.refunded";

    if (!isApproved && !isCanceled) {
      return new Response("ignored", { status: 200 });
    }

    const data = body.data as Record<string, unknown>;
    const customer = data.customer as Record<string, unknown>;
    const product = data.product as Record<string, unknown>;
    const email = customer?.email as string;
    const productId = product?.id as string;

    if (!email) {
      return new Response("missing email", { status: 400 });
    }

    const supabaseUrl = env.SUPABASE_URL;
    const serviceKey = env.SUPABASE_SERVICE_KEY;

    if (!supabaseUrl || !serviceKey) {
      return new Response("missing env vars", { status: 500 });
    }

    const supabase = createClient(supabaseUrl, serviceKey);
    const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers({ perPage: 1000 });

    if (authError) {
      return new Response(JSON.stringify({ error: authError.message }), { status: 500 });
    }

    const user = authUsers.users.find((u) => u.email === email);
    if (!user) {
      return new Response("user not found", { status: 404 });
    }

    if (isCanceled) {
      await supabase.from("profiles").update({ plan: "essencial" }).eq("user_id", user.id);
      return new Response("plan downgraded", { status: 200 });
    }

    const plan = productId ? PLAN_MAP[productId] : undefined;
    if (!plan) {
      return new Response("unknown product", { status: 400 });
    }

    const { error } = await supabase
      .from("profiles")
      .upsert(
        { user_id: user.id, plan, theme_color: "#F2490C", is_dark_mode: false },
        { onConflict: "user_id" }
      );

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 500 });
    }

    return new Response("ok", { status: 200 });
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { "content-type": "application/json" },
    });
  }
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    const url = new URL(request.url);

    if (url.pathname === "/api/webhook/cakto" && request.method === "POST") {
      return handleWebhook(request, env as Record<string, string>);
    }

    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return brandedErrorResponse();
    }
  },
};
