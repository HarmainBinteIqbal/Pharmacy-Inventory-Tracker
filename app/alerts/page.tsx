"use client";

import { useCallback, useEffect, useState } from "react";

type Alert = {
  alert_id: number;
  alert_type: "low_stock" | "near_expiry";
  is_resolved: boolean;
  created_at: string;
  medicine: { name: string } | null;
  batch: { batch_no: string; expiry_date: string } | null;
};

export default function AlertsPage() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isChecking, setIsChecking] = useState(false);
  const [resolvingAlertId, setResolvingAlertId] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const loadAlerts = useCallback(async () => {
    try {
      const response = await fetch("/api/alerts", { cache: "no-store" });
      const result: unknown = await response.json();

      if (!response.ok) {
        throw new Error(getErrorMessage(result, "Unable to load alerts."));
      }
      if (!Array.isArray(result)) {
        throw new Error("The alerts response was invalid.");
      }

      setAlerts(result as Alert[]);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to load alerts.",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let isCurrent = true;

    void fetch("/api/alerts", { cache: "no-store" })
      .then(async (response) => {
        const result: unknown = await response.json();
        if (!response.ok) {
          throw new Error(getErrorMessage(result, "Unable to load alerts."));
        }
        if (!Array.isArray(result)) {
          throw new Error("The alerts response was invalid.");
        }
        return result as Alert[];
      })
      .then((rows) => {
        if (isCurrent) {
          setAlerts(rows);
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setErrorMessage(
            error instanceof Error ? error.message : "Unable to load alerts.",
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

  async function handleCheckExpiry() {
    setErrorMessage("");
    setSuccessMessage("");
    setIsChecking(true);

    try {
      const response = await fetch("/api/alerts/check-expiry", {
        method: "POST",
        cache: "no-store",
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "Unable to check expiry."),
        );
      }
      if (!isRecord(result) || typeof result.created !== "number") {
        throw new Error("The expiry check response was invalid.");
      }

      setSuccessMessage(
        `Expiry check complete. ${result.created} new alert${result.created === 1 ? "" : "s"} created.`,
      );
      setIsLoading(true);
      await loadAlerts();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to check expiry.",
      );
    } finally {
      setIsChecking(false);
    }
  }

  async function handleResolve(alertId: number) {
    setErrorMessage("");
    setSuccessMessage("");
    setResolvingAlertId(alertId);

    try {
      const response = await fetch("/api/alerts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        cache: "no-store",
        body: JSON.stringify({ alert_id: alertId }),
      });
      const result: unknown = await response.json();

      if (!response.ok) {
        throw new Error(
          getErrorMessage(result, "Unable to resolve alert."),
        );
      }

      setSuccessMessage("Alert marked as resolved.");
      setIsLoading(true);
      await loadAlerts();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to resolve alert.",
      );
    } finally {
      setResolvingAlertId(null);
    }
  }

  const isMutating = isChecking || resolvingAlertId !== null;

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-emerald-700">Monitoring</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900">
            Alerts
          </h1>
        </div>
        <button
          className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
          disabled={isLoading || isMutating}
          onClick={handleCheckExpiry}
          type="button"
        >
          {isChecking ? "Checking expiry…" : "Check expiry now"}
        </button>
      </div>

      {errorMessage && (
        <p
          className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700"
          role="alert"
        >
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p
          className="mb-4 rounded-lg bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
          role="status"
        >
          {successMessage}
        </p>
      )}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-semibold text-slate-900">Alert list</h2>
        </div>
        {isLoading ? (
          <p className="px-6 py-8 text-sm text-slate-600" role="status">
            Loading alerts…
          </p>
        ) : alerts.length === 0 ? (
          <p className="px-6 py-8 text-sm text-slate-600">
            No alerts have been recorded.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-6 py-3 font-semibold">Type</th>
                  <th className="px-6 py-3 font-semibold">Medicine / batch</th>
                  <th className="px-6 py-3 font-semibold">Expiry date</th>
                  <th className="px-6 py-3 font-semibold">Created</th>
                  <th className="px-6 py-3 font-semibold">Status</th>
                  <th className="px-6 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {alerts.map((alert) => (
                  <tr className="text-slate-700" key={alert.alert_id}>
                    <td className="px-6 py-4 font-medium text-slate-900">
                      {alert.alert_type === "low_stock"
                        ? "Low stock"
                        : "Near expiry"}
                    </td>
                    <td className="px-6 py-4">
                      {alert.alert_type === "low_stock"
                        ? alert.medicine?.name || "—"
                        : alert.batch?.batch_no || "—"}
                    </td>
                    <td className="px-6 py-4">
                      {alert.batch?.expiry_date || "—"}
                    </td>
                    <td className="px-6 py-4">
                      {new Date(alert.created_at).toLocaleString()}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                          alert.is_resolved
                            ? "bg-slate-100 text-slate-600"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {alert.is_resolved ? "Resolved" : "Unresolved"}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      {alert.is_resolved ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        <button
                          className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
                          disabled={isLoading || isMutating}
                          onClick={() => handleResolve(alert.alert_id)}
                          type="button"
                        >
                          {resolvingAlertId === alert.alert_id
                            ? "Resolving…"
                            : "Mark resolved"}
                        </button>
                      )}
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

function getErrorMessage(value: unknown, fallback: string) {
  return isRecord(value) && typeof value.error === "string"
    ? value.error
    : fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
