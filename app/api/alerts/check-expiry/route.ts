import { createClient } from "@/lib/supabase/server";

const responseHeaders = { "Cache-Control": "no-store, max-age=0" };

export async function POST() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();

  if (authError) {
    throw authError;
  }
  if (!authData?.claims?.sub) {
    return Response.json(
      { error: "You must be signed in to check expiry." },
      { status: 401, headers: responseHeaders },
    );
  }

  const { data, error } = await supabase.rpc("check_near_expiry");
  if (error) {
    return Response.json(
      { error: error.message },
      { status: 400, headers: responseHeaders },
    );
  }

  return Response.json(
    { created: data },
    { headers: responseHeaders },
  );
}
