"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import API from "@/lib/api";
import AppShell from "@/components/shared/AppShell";
import FormField from "@/components/shared/FormField";
import { useToast } from "@/components/shared/ToastProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";

const setNested = (target, path, value) => {
  const keys = path.split(".");
  let cursor = target;
  keys.slice(0, -1).forEach((key) => {
    cursor[key] ||= {};
    cursor = cursor[key];
  });
  cursor[keys.at(-1)] = value;
};

export default function ResourceForm({ title, subtitle, endpoint, redirectTo, fields, buildPayload }) {
  const router = useRouter();
  const toast = useToast();
  const submittingRef = useRef(false);
  const [values, setValues] = useState({});
  const [options, setOptions] = useState({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all(
      fields
        .filter((f) => f.source)
        .map(async (f) => {
          const { data } = await API.get(f.source.endpoint, { params: { limit: 100 } });
          return [f.name, data[f.source.key] || data.records || []];
        })
    )
      .then((entries) => {
        if (active) setOptions(Object.fromEntries(entries));
      })
      .catch((e) => {
        if (active) setError(e.response?.data?.message || "Unable to load form options");
      });
    return () => {
      active = false;
    };
  }, [fields]);

  const submit = async (event) => {
    event.preventDefault();
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const payload = {};
      fields.forEach((field) => {
        let value = values[field.name];
        if (field.kind === "money" && value !== undefined && value !== "") value = Math.round(Number(value) * 100);
        if (field.kind === "number" && value !== undefined && value !== "") value = Number(value);
        if (value !== undefined && value !== "") setNested(payload, field.name, value);
      });
      await API.post(endpoint, buildPayload ? buildPayload(payload) : payload);
      toast.success("Saved successfully", `${title} record created.`);
      router.push(redirectTo);
    } catch (e) {
      const msg = e.response?.data?.message || "Unable to save record";
      setError(msg);
      toast.error("Save failed", msg);
    } finally {
      submittingRef.current = false;
      setSaving(false);
    }
  };

  return (
    <AppShell title={title} subtitle={subtitle}>
      <Card className="mx-auto max-w-3xl bg-white">
        <CardContent className="pt-2">
          <form method="post" onSubmit={submit} className="grid gap-5 sm:grid-cols-2">
            {fields.map((field) => {
              const id = `rf-${field.name.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
              return (
                <FormField
                  key={field.name}
                  label={field.label}
                  htmlFor={id}
                  required={Boolean(field.required)}
                  helper={field.helper}
                  className={field.wide ? "sm:col-span-2" : ""}
                >
                  {field.options || field.source ? (
                    <select
                      id={id}
                      required={field.required}
                      value={values[field.name] || ""}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
                      className="h-10 w-full rounded-lg border border-input bg-white px-3 text-sm outline-none focus:border-ring focus:ring-3 focus:ring-ring/25"
                    >
                      <option value="">Select {field.label.toLowerCase()}</option>
                      {(field.options || options[field.name] || []).map((option) => {
                        const value = field.options ? option.value : option._id;
                        const label = field.options ? option.label : field.source.label(option);
                        return (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        );
                      })}
                    </select>
                  ) : (
                    <Input
                      id={id}
                      required={field.required}
                      type={field.type || (field.kind === "number" || field.kind === "money" ? "number" : "text")}
                      min={field.min}
                      step={field.kind === "money" ? "0.01" : field.step}
                      placeholder={field.placeholder}
                      value={values[field.name] || ""}
                      onChange={(e) => setValues((prev) => ({ ...prev, [field.name]: e.target.value }))}
                    />
                  )}
                </FormField>
              );
            })}

            {error && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:col-span-2">
                {error}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-zinc-100 pt-4 sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => router.push(redirectTo)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? "Saving…" : "Save record"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </AppShell>
  );
}
