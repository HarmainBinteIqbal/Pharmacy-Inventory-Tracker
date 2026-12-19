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
      { error: "You must be signed in to view medicines." },
      { status: 401, headers: responseHeaders },
    );
  }

  const medicines: Record<string, unknown>[] = [];
  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await supabase
      .from("medicines")
      .select("*")
      .order("medicine_id", { ascending: true })
      .range(from, from + PAGE_SIZE - 1);

    if (error) {
      return Response.json(
        { error: error.message },
        { status: 500, headers: responseHeaders },
      );
    }

    medicines.push(...data);
    if (data.length < PAGE_SIZE) {
      break;
    }
  }

  return Response.json(medicines, { headers: responseHeaders });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();

  if (authError) {
    throw authError;
  }
  if (!authData?.claims?.sub) {
    return Response.json(
      { error: "You must be signed in to add medicines." },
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
      { error: "Medicine details are required." },
      { status: 400, headers: responseHeaders },
    );
  }

  const { name, generic_name, unit_price, min_stock } = body;
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof generic_name !== "string" ||
    !generic_name.trim() ||
    typeof unit_price !== "number" ||
    !Number.isFinite(unit_price) ||
    unit_price < 0 ||
    typeof min_stock !== "number" ||
    !Number.isInteger(min_stock) ||
    min_stock < 0
  ) {
    return Response.json(
      { error: "Enter valid medicine details." },
      { status: 400, headers: responseHeaders },
    );
  }

  const { data, error } = await supabase
    .from("medicines")
    .insert({
      name: name.trim(),
      generic_name: generic_name.trim(),
      unit_price,
      min_stock,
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
