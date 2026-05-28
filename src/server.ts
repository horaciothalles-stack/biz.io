async function handleWebhook(request: Request, env: Record<string, string>): Promise<Response> {
  try {
    const body = await request.json() as Record<string, unknown>;

    if (body.event !== "payment.approved") {
      return new Response("ignored", { status: 200 });
    }

    const data = body.data as Record<string, unknown>;
    const customer = data.customer as Record<string, unknown>;
    const product = data.product as Record<string, unknown>;
    const email = customer?.email as string;
    const productId = product?.id as string;

    if (!email || !productId) {
      return new Response("missing fields", { status: 400 });
    }

    const plan = PLAN_MAP[productId];
    if (!plan) {
      return new Response("unknown product", { status: 400 });
    }

    const supabaseUrl = env.SUPABASE_URL || process.env.SUPABASE_URL;
    const serviceKey = env.SUPABASE_SERVICE_KEY || process.env.SUPABASE_SERVICE_KEY;

    if (!supabaseUrl || !serviceKey) {
      return new Response("missing env vars", { status: 500 });
    }

    const supabase = createClient(supabaseUrl, serviceKey);

    // Busca o user_id diretamente pela tabela auth.users via RPC
    const { data: userData, error: userError } = await supabase
      .from("profiles")
      .select("user_id")
      .eq("email", email)
      .single();

    // Se não achou por email na profiles, tenta buscar via admin
    if (userError || !userData) {
      const { data: authUsers, error: authError } = await supabase.auth.admin.listUsers({
        perPage: 1000,
      });
      if (authError) throw authError;

      const user = authUsers.users.find((u) => u.email === email);
      if (!user) return new Response("user not found", { status: 404 });

      const { error } = await supabase
        .from("profiles")
        .update({ plan })
        .eq("user_id", user.id);

      if (error) throw error;
      return new Response("ok", { status: 200 });
    }

    const { error } = await supabase
      .from("profiles")
      .update({ plan })
      .eq("user_id", userData.user_id);

    if (error) throw error;
    return new Response("ok", { status: 200 });

  } catch (err) {
    console.error("Webhook error:", err);
    return new Response(JSON.stringify({ error: String(err) }), { 
      status: 500,
      headers: { "content-type": "application/json" }
    });
  }
}
