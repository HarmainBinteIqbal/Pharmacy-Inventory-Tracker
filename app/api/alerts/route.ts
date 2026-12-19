import { createClient } from "@/lib/supabase/server";

const PAGE_SIZE = 500;
const responseHeaders = { "Cache-Control": "no-store, max-age=0" };

type AlertRow = {
  alert_id: number;
  alert_type: string;
  is_resolved: boolean;
  created_at: string;
  medicine: { name: string } | null;
  batch: { batch_no: string; expiry_date: string } | null;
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
    return jsonError("You must be signed in to view alerts.", 401);
  }

  const alerts = await loadAllRows<AlertRow>(async (from, to) => {
    const { data, error } = await supabase
      .from("alerts")
      .select(
        "alert_id,alert_type,is_resolved,created_at,medicine:medicines(name),batch:batches(batch_no,expiry_date)",
      )
      .order("is_resolved", { ascending: true })
      .order("created_at", { ascending: false })
      .order("alert_id", { ascending: false })
      .range(from, to);
    return { data: data as AlertRow[] | null, error };
  });

  if (alerts.error) {
    return jsonError(alerts.error);
  }
  if (!alerts.data) {
    return jsonError("No alerts were returned from the database.");
  }

  return Response.json(alerts.data, { headers: responseHeaders });
}

export async function PATCH(request: Request) {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getClaims();

  if (authError) {
    throw authError;
  }
  if (!authData?.claims?.sub) {
    return jsonError("You must be signed in to update alerts.", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Request body must be valid JSON.", 400);
  }

  if (!isRecord(body)) {
    return jsonError("A valid alert ID is required.", 400);
  }

  const alertId = body.alert_id;
  if (
    typeof alertId !== "number" ||
    !Number.isInteger(alertId) ||
    alertId <= 0
  ) {
    return jsonError("A valid alert ID is required.", 400);
  }

  const { data, error } = await supabase
    .from("alerts")
    .update({ is_resolved: true })
    .eq("alert_id", alertId)
    .select("alert_id,is_resolved")
    .maybeSingle();

  if (error) {
    return jsonError(error.message);
  }
  if (!data) {
    return jsonError("Alert not found.", 404);
  }

  return Response.json(data, { headers: responseHeaders });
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
