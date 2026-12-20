"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";

type Supplier = {
  supplier_id: number | string;
  name: string;
  phone: string | null;
  address: string | null;
};

type SupplierForm = {
  name: string;
  phone: string;
  address: string;
};

const emptyForm: SupplierForm = {
  name: "",
  phone: "",
  address: "",
};

export default function SuppliersPage() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [form, setForm] = useState<SupplierForm>(emptyForm);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadSuppliers = useCallback(async () => {
    try {
      const response = await fetch("/api/suppliers", { cache: "no-store" });
      const result: unknown = await response.json();

      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Unable to load suppliers.";
        throw new Error(message);
      }

      if (!Array.isArray(result)) {
        throw new Error("The supplier response was invalid.");
      }
      setSuppliers(result as Supplier[]);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to load suppliers.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCurrent = true;

    void fetch("/api/suppliers", { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) {
          const message =
            isRecord(result) && typeof result.error === "string"
              ? result.error
              : "Unable to load suppliers.";
          throw new Error(message);
        }
        if (!Array.isArray(result)) {
          throw new Error("The supplier response was invalid.");
        }
        return result as Supplier[];
      })
      .then((rows) => {
        if (isCurrent) {
          setSuppliers(rows);
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setErrorMessage(
            error instanceof Error ? error.message : "Unable to load suppliers.",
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
      const response = await fetch("/api/suppliers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({
          name: form.name.trim(),
          phone: form.phone.trim(),
          address: form.address.trim(),
        }),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        const message =
          isRecord(result) && typeof result.error === "string"
            ? result.error
            : "Unable to add supplier.";
        throw new Error(message);
      }

      setForm(emptyForm);
      setSuccessMessage("Supplier added successfully.");
      setErrorMessage("");
      setIsLoading(true);
      await loadSuppliers();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to add supplier.",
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
          Suppliers
        </h1>
      </div>

      <section className="mb-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h2 className="text-lg font-semibold text-slate-900">Add supplier</h2>
        <form
          className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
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
            Phone
            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              onChange={(event) =>
                setForm((current) => ({ ...current, phone: event.target.value }))
              }
              required
              type="tel"
              value={form.phone}
            />
          </label>
          <label className="text-sm font-medium text-slate-700 sm:col-span-2 lg:col-span-1">
            Address
            <input
              className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 font-normal outline-none focus:border-emerald-600 focus:ring-4 focus:ring-emerald-600/10"
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  address: event.target.value,
                }))
              }
              required
              value={form.address}
            />
          </label>
          <div className="sm:col-span-2 lg:col-span-3">
            <button
              className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
              disabled={isSaving}
              type="submit"
            >
              {isSaving ? "Adding…" : "Add supplier"}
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
          <h2 className="font-semibold text-slate-900">Supplier list</h2>
        </div>
        {isLoading ? (
          <div className="space-y-4 px-6 py-6" role="status">
            <span className="sr-only">Loading suppliers…</span>
            <div className="loading-skeleton h-4 w-1/4" />
            <div className="loading-skeleton h-4 w-3/4" />
            <div className="loading-skeleton h-4 w-1/2" />
          </div>
        ) : suppliers.length === 0 ? (
          <p className="empty-state text-sm">
            No suppliers have been added yet.
          </p>
        ) : (
          <div className="table-scroll">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3 font-semibold">ID</th>
                  <th className="px-6 py-3 font-semibold">Name</th>
                  <th className="px-6 py-3 font-semibold">Phone</th>
                  <th className="px-6 py-3 font-semibold">Address</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {suppliers.map((supplier) => (
                  <tr className="text-slate-700" key={supplier.supplier_id}>
                    <td className="px-6 py-4">{supplier.supplier_id}</td>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {supplier.name}
                    </td>
                    <td className="px-6 py-4">{supplier.phone || "—"}</td>
                    <td className="px-6 py-4">{supplier.address || "—"}</td>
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
