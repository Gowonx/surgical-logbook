// Creates a private account. The address is not checked by email yet, which is needed before real people use it.
import { createClient } from "jsr:@supabase/supabase-js@2";

const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Content-Type": "application/json" };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply(405, { message: "Not allowed" });
  const { email, password } = await req.json().catch(() => ({}));
  if (typeof email !== "string" || email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { message: "Enter your email address." });
  if (typeof password !== "string" || password.length < 8 || password.length > 72) return reply(400, { message: "Use a password of 8 to 72 characters." });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const made = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (made.error) return reply(400, { message: made.error.code === "email_exists" ? "There is already an account with this email. Sign in instead." : "The account could not be created. Check the email and password." });
  const { data: opened, error } = await db.rpc("open_logbook", { account: made.data.user.id });
  if (error || !opened) { await db.auth.admin.deleteUser(made.data.user.id); return reply(429, { message: "No more test accounts can be made today. Try again tomorrow." }); }
  return reply(200, { ok: true });
});
