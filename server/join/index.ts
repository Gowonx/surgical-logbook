// Creates an account for someone holding a valid joining code from their coordinator, and connects the two.
import { createClient } from "jsr:@supabase/supabase-js@2";

const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, apikey, content-type", "Content-Type": "application/json" };
const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers });
  if (req.method !== "POST") return reply(405, { message: "Not allowed" });
  const { code, email, password } = await req.json().catch(() => ({}));
  if (typeof code !== "string" || typeof email !== "string" || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { message: "Enter your email address." });
  if (typeof password !== "string" || password.length < 8 || password.length > 72) return reply(400, { message: "Use a password of at least 8 characters." });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data: who } = await db.rpc("check_code", { code });
  if (!who) return reply(400, { message: "That code is not valid. It may have been used already." });
  const { data: spare } = await db.rpc("spare_account", { email });
  if (spare) await db.auth.admin.deleteUser(spare); // also ends its old sign-ins
  const made = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (made.error) return reply(400, { message: made.error.code === "email_exists" ? "There is already an account with this email. Sign in instead, then enter your code." : "The account could not be created. Check the email and password." });
  const { error } = await db.rpc("attach_user", { code, account: made.data.user.id });
  if (error) { await db.auth.admin.deleteUser(made.data.user.id); return reply(400, { message: error.message }); }
  return reply(200, { ok: true });
});
