"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Batch = {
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

type BatchData = {
  batches: Batch[];
  medicines: MedicineOption[];
  suppliers: SupplierOption[];
};

type BatchForm = {
  medicine_id: string;
  supplier_id: string;
  batch_no: string;
  quantity: string;
  cost_price: string;
  expiry_date: string;
};

const emptyForm: BatchForm = {
  medicine_id: "",
  supplier_id: "",
  batch_no: "",
  quantity: "",
  cost_price: "",
  expiry_date: "",
};

export default function BatchesPage() {
  const [inventory, setInventory] = useState<BatchData>({
    batches: [],
    medicines: [],
    suppliers: [],
  });
  const [form, setForm] = useState<BatchForm>(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadBatches = useCallback(async () => {
    try {
      const response = await fetch("/api/batches", { cache: "no-store" });
      const result: unknown = await response.json();

      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Unable to load batches.";
        throw new Error(message);
      }

      if (!isBatchData(result)) {
        throw new Error("The batch response was invalid.");
      }
      setInventory(result);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to load batches.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCurrent = true;

    void fetch("/api/batches", { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) {
          const message =
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Unable to load batches.";
          throw new Error(message);
        }
        if (!isBatchData(result)) {
          throw new Error("The batch response was invalid.");
        }
        return result;
      })
      .then((data) => {
        if (isCurrent) {
          setInventory(data);
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setErrorMessage(
            error instanceof Error ? error.message : "Unable to load batches.",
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
    setIsSaving(true);

    try {
      const response = await fetch("/api/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          medicine_id: form.medicine_id,
          supplier_id: form.supplier_id,
          batch_no: form.batch_no.trim(),
          quantity: Number(form.quantity),
          cost_price: Number(form.cost_price),
          expiry_date: form.expiry_date,
        }),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Unable to add batch.";
        throw new Error(message);
      }

      setForm(emptyForm);
      setSuccessMessage("Batch added successfully.");
      setErrorMessage("");
      setIsLoading(true);
      await loadBatches();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to add batch.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  const hasOptions =
    inventory.medicines.length > 0 && inventory.suppliers.length > 0;

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-8">
        <p className="text-sm font-medium text-emerald-700">Inventory</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Batches
        </h1>
      </div>

      <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Add batch</h2>
        <form
          className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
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
              {inventory.medicines.map((medicine) => (
                <option
                  key={medicine.medicine_id}
                  value={medicine.medicine_id}
                >
                  {medicine.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Supplier
            <select
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  supplier_id: event.target.value,
                }))
              }
              required
              value={form.supplier_id}
            >
              <option value="">Select a supplier</option>
              {inventory.suppliers.map((supplier) => (
                <option
                  key={supplier.supplier_id}
                  value={supplier.supplier_id}
                >
                  {supplier.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm font-medium text-slate-700">
            Batch number
            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  batch_no: event.target.value,
                }))
              }
              required
              value={form.batch_no}
            />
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
          <label className="text-sm font-medium text-slate-700">
            Cost price
            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              min="0"
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  cost_price: event.target.value,
                }))
              }
              required
              step="0.01"
              type="number"
              value={form.cost_price}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Expiry date
            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  expiry_date: event.target.value,
                }))
              }
              required
              type="date"
              value={form.expiry_date}
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-3">
            <button
              className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving || isLoading || !hasOptions}
              type="submit"
            >
              {isSaving ? "Adding…" : "Add batch"}
            </button>
            {!isLoading && !hasOptions && (
              <p className="mt-3 text-sm text-slate-600" role="status">
                Add at least one medicine and supplier before creating a batch.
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

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-semibold text-slate-900">Batch list</h2>
        </div>
        {isLoading ? (
          <div className="space-y-4 px-6 py-6" role="status">
            <span className="sr-only">Loading batches…</span>
            <div className="loading-skeleton h-4 w-1/4" />
            <div className="loading-skeleton h-4 w-3/4" />
            <div className="loading-skeleton h-4 w-1/2" />
          </div>
        ) : inventory.batches.length === 0 ? (
          <p className="empty-state text-sm">
            No batches have been added yet.
          </p>
        ) : (
          <div className="table-scroll">
            <table className="min-w-[820px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3 font-semibold">Medicine</th>
                  <th className="px-6 py-3 font-semibold">Supplier</th>
                  <th className="px-6 py-3 font-semibold">Batch number</th>
                  <th className="px-6 py-3 text-right font-semibold">
                    Quantity
                  </th>
                  <th className="px-6 py-3 font-semibold">Expiry date</th>
                  <th className="px-6 py-3 font-semibold">Expiry status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {inventory.batches.map((batch) => {
                  const expiryStatus = getExpiryStatus(batch.expiry_date);

                  return (
                    <tr className="text-slate-700" key={batch.batch_id}>
                      <td className="px-6 py-4 font-medium text-slate-900">
                        {batch.medicine?.name || "—"}
                      </td>
                      <td className="px-6 py-4">
                        {batch.supplier?.name || "—"}
                      </td>
                      <td className="px-6 py-4">{batch.batch_no}</td>
                      <td className="px-6 py-4 text-right">
                        {batch.quantity}
                      </td>
                      <td className="px-6 py-4">{batch.expiry_date}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`status-badge ${expiryStatus.className}`}
                        >
                          {expiryStatus.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isBatchData(value: unknown): value is BatchData {
  return (
    isRecord(value) &&
    Array.isArray(value.batches) &&
    Array.isArray(value.medicines) &&
    Array.isArray(value.suppliers)
  );
}

function getExpiryStatus(expiryDate: string) {
  const [year, month, day] = expiryDate.split("-").map(Number);
  const expiryDay = Date.UTC(year, month - 1, day);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const daysUntilExpiry = Math.floor(
    (expiryDay - today) / (24 * 60 * 60 * 1000),
  );

  if (daysUntilExpiry < 0) {
    return { label: "Expired", className: "status-danger" };
  }
  if (daysUntilExpiry <= 30) {
    return {
      label:
        daysUntilExpiry === 0
          ? "Expires today"
          : `Expires in ${daysUntilExpiry} days`,
      className: "status-warning",
    };
  }
  return { label: "OK", className: "status-ok" };
}
