import { createClient } from "@/lib/supabase/server";

const PAGE_SIZE = 500;
const responseHeaders = { "Cache-Control": "no-store, max-age=0" };

type BatchRow = {
  batch_id: number | string;
  batch_no: string;
  quantity: number;
  expiry_date: string;
  medicine: { name: string } | null;
  supplier: { name: string } | null;
};

type MedicineOption = {
  medicine_id: number | string;
  name: string;
};

type SupplierOption = {
  supplier_id: number | string;
  name: string;
};

type PageResult<T> = {
  data: T[] | null;
  error: { message: string } | null;
};

export async function GET() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();

  if (authError) {
    throw authError;
  }
  if (!authData?.claims?.sub) {
    return jsonError("You must be signed in to view batches.", 401);
  }

  const batches = await loadAllRows<BatchRow>(async (from, to) => {
    const { data, error } = await supabase
      .from("batches")
      .select(
        "batch_id,batch_no,quantity,expiry_date,medicine:medicines(name),supplier:suppliers(name)",
      )
      .order("batch_id", { ascending: true })
      .range(from, to);
    return { data: data as BatchRow[] | null, error };
  });
  if (batches.error) {
    return jsonError(batches.error);
  }

  const medicines = await loadAllRows<MedicineOption>(async (from, to) => {
    const { data, error } = await supabase
      .from("medicines")
      .select("medicine_id,name")
      .order("medicine_id", { ascending: true })
      .range(from, to);
    return { data: data as MedicineOption[] | null, error };
  });
  if (medicines.error) {
    return jsonError(medicines.error);
  }

  const suppliers = await loadAllRows<SupplierOption>(async (from, to) => {
    const { data, error } = await supabase
      .from("suppliers")
      .select("supplier_id,name")
      .order("supplier_id", { ascending: true })
      .range(from, to);
    return { data: data as SupplierOption[] | null, error };
  });
  if (suppliers.error) {
    return jsonError(suppliers.error);
  }

  return Response.json(
    {
      batches: batches.data,
      medicines: medicines.data,
      suppliers: suppliers.data,
    },
    { headers: responseHeaders },
  );
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();

  if (authError) {
    throw authError;
  }
  if (!authData?.claims?.sub) {
    return jsonError("You must be signed in to add batches.", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Request body must be valid JSON.", 400);
  }

  if (!isRecord(body)) {
    return jsonError("Batch details are required.", 400);
  }

  const { medicine_id, supplier_id, batch_no, quantity, cost_price, expiry_date } =
    body;
  if (
    typeof medicine_id !== "string" ||
    !medicine_id.trim() ||
    typeof supplier_id !== "string" ||
    !supplier_id.trim() ||
    typeof batch_no !== "string" ||
    !batch_no.trim() ||
    typeof quantity !== "number" ||
    !Number.isInteger(quantity) ||
    quantity <= 0 ||
    typeof cost_price !== "number" ||
    !Number.isFinite(cost_price) ||
    cost_price < 0 ||
    typeof expiry_date !== "string" ||
    !isDateOnly(expiry_date)
  ) {
    return jsonError("Enter valid batch details.", 400);
  }

  const { data, error } = await supabase
    .from("batches")
    .insert({
      medicine_id,
      supplier_id,
      batch_no: batch_no.trim(),
      quantity,
      cost_price,
      expiry_date,
    })
    .select("*")
    .single();

  if (error) {
    return jsonError(error.message);
  }

  return Response.json(data, { status: 201, headers: responseHeaders });
}

async function loadAllRows<T>(
  fetchPage: (from: number, to: number) => Promise<PageResult<T>>,
): Promise<{ data: T[] | null; error: string | null }> {
  const rows: T[] = [];

  for (let from = 0; ; from += PAGE_SIZE) {
    const { data, error } = await fetchPage(from, from + PAGE_SIZE - 1);
    if (error) {
      return { data: null, error: error.message };
    }
    if (!data) {
      return { data: null, error: "No data was returned from the database." };
    }

    rows.push(...data);
    if (data.length < PAGE_SIZE) {
      return { data: rows, error: null };
    }
  }
}

function isDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jsonError(message: string, status = 500) {
  return Response.json(
    { error: message },
    { status, headers: responseHeaders },
  );
}
