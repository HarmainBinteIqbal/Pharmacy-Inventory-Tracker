import { createClient } from "@/lib/supabase/server";

const PAGE_SIZE = 500;
const responseHeaders = { "Cache-Control": "no-store, max-age=0" };

type MedicineOption = {
  medicine_id: number;
  name: string;
};

type SaleQuantity = {
  sale_id: number;
  quantity: number;
};

type SaleItemRow = {
  sale_item_id: number;
  quantity: number;
  unit_price: number;
  batch: { batch_no: string } | null;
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
    return jsonError("You must be signed in to view sales.", 401);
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
  if (!medicines.data) {
    return jsonError("No medicines were returned from the database.");
  }

  const { data: sales, error: salesError } = await supabase
    .from("sales")
    .select("sale_id,sale_date")
    .order("sale_date", { ascending: false })
    .order("sale_id", { ascending: false })
    .limit(10);

  if (salesError) {
    return jsonError(salesError.message);
  }

  const totalUnitsBySale = new Map<number, number>();
  const saleIds = sales.map((sale) => sale.sale_id);

  if (saleIds.length > 0) {
    const saleItems = await loadAllRows<SaleQuantity>(async (from, to) => {
      const { data, error } = await supabase
        .from("sale_items")
        .select("sale_id,quantity")
        .in("sale_id", saleIds)
        .order("sale_id", { ascending: true })
        .range(from, to);
      return { data: data as SaleQuantity[] | null, error };
    });

    if (saleItems.error) {
      return jsonError(saleItems.error);
    }
    if (!saleItems.data) {
      return jsonError("No sale items were returned from the database.");
    }

    for (const item of saleItems.data) {
      totalUnitsBySale.set(
        item.sale_id,
        (totalUnitsBySale.get(item.sale_id) ?? 0) + item.quantity,
      );
    }
  }

  return Response.json(
    {
      medicines: medicines.data,
      recentSales: sales.map((sale) => ({
        ...sale,
        total_units: totalUnitsBySale.get(sale.sale_id) ?? 0,
      })),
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
    return jsonError("You must be signed in to make a sale.", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Request body must be valid JSON.", 400);
  }

  if (!isRecord(body)) {
    return jsonError("Sale details are required.", 400);
  }

  const medicineId = Number(body.medicine_id);
  const quantity = Number(body.quantity);

  if (
    !Number.isInteger(medicineId) ||
    medicineId <= 0 ||
    !Number.isInteger(quantity) ||
    quantity <= 0
  ) {
    return jsonError("Select a medicine and enter a quantity greater than 0.", 400);
  }

  const { data: saleId, error: saleError } = await supabase.rpc("make_sale", {
    p_medicine_id: medicineId,
    p_qty: quantity,
  });

  if (saleError) {
    return jsonError(saleError.message, 400);
  }

  if (typeof saleId !== "number" || !Number.isInteger(saleId)) {
    return jsonError("The sale function did not return a valid sale ID.");
  }

  const saleItems = await loadAllRows<SaleItemRow>(async (from, to) => {
    const { data, error } = await supabase
      .from("sale_items")
      .select("sale_item_id,quantity,unit_price,batch:batches(batch_no)")
      .eq("sale_id", saleId)
      .order("sale_item_id", { ascending: true })
      .range(from, to);
    return { data: data as SaleItemRow[] | null, error };
  });

  if (saleItems.error || !saleItems.data) {
    return Response.json(
      {
        sale_id: saleId,
        items: [],
        detailsError:
          saleItems.error ?? "No sale item details were returned from the database.",
      },
      { status: 201, headers: responseHeaders },
    );
  }

  return Response.json(
    {
      sale_id: saleId,
      items: saleItems.data,
    },
    { status: 201, headers: responseHeaders },
  );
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function jsonError(message: string, status = 500) {
  return Response.json(
    { error: message },
    { status, headers: responseHeaders },
  );
}
