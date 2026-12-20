"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Medicine = {
  medicine_id: number | string;
  name: string;
  generic_name: string | null;
  unit_price: number;
  min_stock: number;
};

type MedicineForm = {
  name: string;
  generic_name: string;
  unit_price: string;
  min_stock: string;
};

const emptyForm: MedicineForm = {
  name: "",
  generic_name: "",
  unit_price: "",
  min_stock: "",
};

export default function MedicinesPage() {
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [form, setForm] = useState<MedicineForm>(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadMedicines = useCallback(async () => {
    try {
      const response = await fetch("/api/medicines", { cache: "no-store" });
      const result: unknown = await response.json();

      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Unable to load medicines.";
        throw new Error(message);
      }

      if (!Array.isArray(result)) {
        throw new Error("The medicine response was invalid.");
      }
      setMedicines(result as Medicine[]);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to load medicines.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCurrent = true;

    void fetch("/api/medicines", { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) {
          const message =
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Unable to load medicines.";
          throw new Error(message);
        }
        if (!Array.isArray(result)) {
          throw new Error("The medicine response was invalid.");
        }
        return result as Medicine[];
      })
      .then((rows) => {
        if (isCurrent) {
          setMedicines(rows);
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setErrorMessage(
            error instanceof Error ? error.message : "Unable to load medicines.",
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
      const response = await fetch("/api/medicines", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          name: form.name.trim(),
          generic_name: form.generic_name.trim(),
          unit_price: Number(form.unit_price),
          min_stock: Number(form.min_stock),
        }),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Unable to add medicine.";
        throw new Error(message);
      }

      setForm(emptyForm);
      setSuccessMessage("Medicine added successfully.");
      setErrorMessage("");
      setIsLoading(true);
      await loadMedicines();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to add medicine.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-8">
        <p className="text-sm font-medium text-emerald-700">Inventory</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
          Medicines
        </h1>
      </div>

      <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Add medicine</h2>
        <form
          className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={handleSubmit}
        >
          <label className="text-sm font-medium text-slate-700">
            Name
            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              onChange={(event) =>
                setForm((current) => ({ ...current, name: event.target.value }))
              }
              required
              value={form.name}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Generic name
            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  generic_name: event.target.value,
                }))
              }
              required
              value={form.generic_name}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Unit price
            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              min="0"
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  unit_price: event.target.value,
                }))
              }
              required
              step="0.01"
              type="number"
              value={form.unit_price}
            />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Minimum stock
            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              min="0"
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  min_stock: event.target.value,
                }))
              }
              required
              step="1"
              type="number"
              value={form.min_stock}
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-4">
            <button
              className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving}
              type="submit"
            >
              {isSaving ? "Adding…" : "Add medicine"}
            </button>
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
          <h2 className="font-semibold text-slate-900">Medicine list</h2>
        </div>
        {isLoading ? (
          <div className="space-y-4 px-6 py-6" role="status">
            <span className="sr-only">Loading medicines…</span>
            <div className="loading-skeleton h-4 w-1/4" />
            <div className="loading-skeleton h-4 w-3/4" />
            <div className="loading-skeleton h-4 w-1/2" />
          </div>
        ) : medicines.length === 0 ? (
          <p className="empty-state text-sm">
            No medicines have been added yet.
          </p>
        ) : (
          <div className="table-scroll">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3 font-semibold">ID</th>
                  <th className="px-6 py-3 font-semibold">Name</th>
                  <th className="px-6 py-3 font-semibold">Generic name</th>
                  <th className="px-6 py-3 text-right font-semibold">
                    Unit price
                  </th>
                  <th className="px-6 py-3 text-right font-semibold">
                    Minimum stock
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {medicines.map((medicine) => (
                  <tr className="text-slate-700" key={medicine.medicine_id}>
                    <td className="px-6 py-4">{medicine.medicine_id}</td>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {medicine.name}
                    </td>
                    <td className="px-6 py-4">
                      {medicine.generic_name || "—"}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {Number(medicine.unit_price).toFixed(2)}
                    </td>
                    <td className="px-6 py-4 text-right">
                      {medicine.min_stock}
                    </td>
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
