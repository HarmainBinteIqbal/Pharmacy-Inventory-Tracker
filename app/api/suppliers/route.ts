import { createClient } from "@/lib/supabase/server";

const PAGE_SIZE = 500;
const responseHeaders = { "Cache-Control": "no-store, max-age=0" };

export async function GET() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();

  if (authError) {
    throw authError;
  }
  if (!authData?.claims?.sub) {
    return Response.json(
      { error: "You must be signed in to view suppliers." },
      { status: 401, headers: responseHeaders },
    );
  }

  const suppliers: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("suppliers")
      .select("*")
      .order("supplier_id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      return Response.json(
        { error: error.message },
        { status: 500, headers: responseHeaders },
      );
    }

    suppliers.push(...data);
    if (data.length < PAGE_SIZE) {
      break;
    }
  }

  return Response.json(suppliers, { headers: responseHeaders });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();

  if (authError) {
    throw authError;
  }
  if (!authData?.claims?.sub) {
    return Response.json(
      { error: "You must be signed in to add suppliers." },
      { status: 401, headers: responseHeaders },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json(
      { error: "Request body must be valid JSON." },
      { status: 400, headers: responseHeaders },
    );
  }

  if (!isRecord(body)) {
    return Response.json(
      { error: "Supplier details are required." },
      { status: 400, headers: responseHeaders },
    );
  }

  const { name, phone, address } = body;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof phone !== "string" ||
    !phone.trim() ||
    typeof address !== "string" ||
    !address.trim()
  ) {
    return Response.json(
      { error: "Enter a name, phone number, and address." },
      { status: 400, headers: responseHeaders },
    );
  }

  const { data, error } = await supabase
    .from("suppliers")
    .insert({
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim(),
    })
    .select("*")
    .single();

  if (error) {
    return Response.json(
      { error: error.message },
      { status: 500, headers: responseHeaders },
    );
  }

  return Response.json(data, { status: 201, headers: responseHeaders });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
