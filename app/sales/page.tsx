"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type MedicineOption = {
  medicine_id: number;
  name: string;
};

type RecentSale = {
  sale_id: number;
  sale_date: string;
  total_units: number;
};

type SalesData = {
  medicines: MedicineOption[];
  recentSales: RecentSale[];
};

type SaleItem = {
  sale_item_id: number;
  quantity: number;
  unit_price: number;
  batch: { batch_no: string } | null;
};

type SaleResult = {
  sale_id: number;
  items: SaleItem[];
  detailsError?: string;
};

type SaleForm = {
  medicine_id: string;
  quantity: string;
};

const emptyForm: SaleForm = {
  medicine_id: "",
  quantity: "",
};

export default function SalesPage() {
  const [salesData, setSalesData] = useState<SalesData>({
    medicines: [],
    recentSales: [],
  });
  const [form, setForm] = useState<SaleForm>(emptyForm);
  const [latestSale, setLatestSale] = useState<SaleResult | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadSales = useCallback(async () => {
    try {
      const response = await fetch("/api/sales", { cache: "no-store" });
      const result: unknown = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(result, "Unable to load sales."));
      }
      if (!isSalesData(result)) {
        throw new Error("The sales response was invalid.");
      }

      setSalesData(result);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to load sales.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCurrent = true;

    void fetch("/api/sales", { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) {
          throw new Error(getErrorMessage(result, "Unable to load sales."));
        }
        if (!isSalesData(result)) {
          throw new Error("The sales response was invalid.");
        }
        return result;
      })
      .then((data) => {
        if (isCurrent) {
          setSalesData(data);
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setErrorMessage(
            error instanceof Error ? error.message : "Unable to load sales.",
          );
        }
      })
      .finally(() => {
        if (isCurrent) {
          setIsLoading(false);
        }
      });

    return () => {
      isCurrent = false;
    };
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");
    setSuccessMessage("");
    setLatestSale(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          medicine_id: form.medicine_id,
          quantity: Number(form.quantity),
        }),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(result, "Unable to complete sale."));
      }
      if (!isSaleResult(result)) {
        throw new Error("The sale response was invalid.");
      }

      setLatestSale(result);
      setSuccessMessage(`Sale #${result.sale_id} completed successfully.`);
      setForm(emptyForm);
      setIsLoading(true);
      await loadSales();
      if (result.detailsError) {
        setErrorMessage(
          `Sale completed, but batch details could not be loaded: ${result.detailsError}`,
        );
      }
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to complete sale.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-8">
        <p className="text-sm font-medium text-emerald-700">Transactions</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Sales
        </h1>
      </div>

      <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Record a sale</h2>
        <form
          className="mt-5 grid gap-4 sm:grid-cols-2"
          onSubmit={handleSubmit}
        >
          <label className="text-sm font-medium text-slate-700">
            Medicine
            <select
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  medicine_id: event.target.value,
                }))
              }
              required
              value={form.medicine_id}
            >
              <option value="">Select a medicine</option>
              {salesData.medicines.map((medicine) => (
                <option key={medicine.medicine_id} value={medicine.medicine_id}>
                  {medicine.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Quantity
            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              min="1"
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  quantity: event.target.value,
                }))
              }
              required
              step="1"
              type="number"
              value={form.quantity}
            />
          </label>
          <div className="sm:col-span-2">
            <button
              className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={
                isSubmitting || isLoading || salesData.medicines.length === 0
              }
              type="submit"
            >
              {isSubmitting ? "Processing sale…" : "Complete sale"}
            </button>
            {!isLoading && salesData.medicines.length === 0 && (
              <p className="mt-3 text-sm text-slate-600" role="status">
                Add a medicine before recording a sale.
              </p>
            )}
          </div>
        </form>
      </section>

      {(errorMessage || successMessage) && (
        <div aria-live="polite" className="toast-stack">
          {errorMessage && (
            <p className="toast-message toast-error" role="alert">
              {errorMessage}
            </p>
          )}
          {successMessage && (
            <p className="toast-message toast-success" role="status">
              {successMessage}
            </p>
          )}
        </div>
      )}

      {latestSale && (
        <section className="mb-8 overflow-hidden rounded-2xl border border-emerald-200 bg-white shadow-sm">
          <div className="border-b border-emerald-100 bg-emerald-50/60 px-6 py-4">
            <h2 className="font-semibold text-slate-900">
              Stock used for sale #{latestSale.sale_id}
            </h2>
          </div>
          {latestSale.items.length === 0 ? (
            <p className="px-6 py-6 text-sm text-slate-600">
              No sale item details were returned.
            </p>
          ) : (
            <div className="table-scroll">
              <table className="w-full min-w-[560px] text-left text-sm">
                <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-6 py-3 font-semibold">Batch number</th>
                    <th className="px-6 py-3 text-right font-semibold">
                      Quantity
                    </th>
                    <th className="px-6 py-3 text-right font-semibold">
                      Unit price
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {latestSale.items.map((item) => (
                    <tr className="text-slate-700" key={item.sale_item_id}>
                      <td className="px-6 py-4 font-medium text-slate-900">
                        {item.batch?.batch_no || "—"}
                      </td>
                      <td className="px-6 py-4 text-right">{item.quantity}</td>
                      <td className="px-6 py-4 text-right">
                        {Number(item.unit_price).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-semibold text-slate-900">10 most recent sales</h2>
        </div>
        {isLoading ? (
          <div className="space-y-4 px-6 py-6" role="status">
            <span className="sr-only">Loading recent sales…</span>
            <div className="loading-skeleton h-4 w-1/4" />
            <div className="loading-skeleton h-4 w-3/4" />
            <div className="loading-skeleton h-4 w-1/2" />
          </div>
        ) : salesData.recentSales.length === 0 ? (
          <p className="empty-state text-sm">
            No sales have been recorded yet.
          </p>
        ) : (
          <div className="table-scroll">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3 font-semibold">Sale ID</th>
                  <th className="px-6 py-3 font-semibold">Date</th>
                  <th className="px-6 py-3 text-right font-semibold">
                    Total units
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salesData.recentSales.map((sale) => (
                  <tr className="text-slate-700" key={sale.sale_id}>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {sale.sale_id}
                    </td>
                    <td className="px-6 py-4">
                      {new Date(sale.sale_date).toLocaleString()}
                    </td>
                    <td className="px-6 py-4 text-right">{sale.total_units}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function getErrorMessage(value: unknown, fallback: string) {
  return isRecord(value) && typeof value.error === "string"
    ? value.error
    : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSalesData(value: unknown): value is SalesData {
  return (
    isRecord(value) &&
    Array.isArray(value.medicines) &&
    Array.isArray(value.recentSales)
  );
}

function isSaleResult(value: unknown): value is SaleResult {
  return (
    isRecord(value) &&
    typeof value.sale_id === "number" &&
    Array.isArray(value.items) &&
    (value.detailsError === undefined ||
      typeof value.detailsError === "string")
  );
}
