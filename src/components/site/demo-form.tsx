import { useId, useState, type FormEvent } from "react";
import { CheckCircle2, ImageOff } from "lucide-react";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type DemoField =
  | {
      kind: "text" | "email" | "tel" | "textarea";
      name: string;
      label: string;
      required?: boolean;
      max?: number;
      placeholder?: string;
      autoComplete?: string;
    }
  | {
      kind: "select";
      name: string;
      label: string;
      options: string[];
      required?: boolean;
      placeholder?: string;
    }
  | { kind: "photo"; name: string; label: string; note: string };

const emailSchema = z.string().trim().email().max(255);
const phoneSchema = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{7,20}$/);

/** Returns an error message, or undefined when the value is acceptable. */
export function validateDemoField(field: DemoField, raw: string): string | undefined {
  if (field.kind === "photo") return undefined;
  const value = raw.trim();
  if (!value) return field.required ? `${field.label} is required` : undefined;
  if (field.kind === "select")
    return field.options.includes(value) ? undefined : "Choose one of the options";
  const max = field.max ?? (field.kind === "textarea" ? 1000 : 120);
  if (value.length > max) return `Keep this under ${max} characters`;
  if (field.kind === "email" && !emailSchema.safeParse(value).success)
    return "Enter a valid email address";
  if (field.kind === "tel" && !phoneSchema.safeParse(value).success)
    return "Enter a phone number using digits, spaces and an optional +";
  return undefined;
}

/**
 * A form that checks what was typed and then discards it.
 * Nothing is sent anywhere or stored on the device.
 */
export function DemoForm({
  fields,
  submitLabel,
  successTitle,
  successBody,
  onSuccess,
  columns = false,
}: {
  fields: DemoField[];
  submitLabel: string;
  successTitle: string;
  successBody: string;
  onSuccess?: () => void;
  columns?: boolean;
}) {
  const uid = useId();
  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);

  function submit(e: FormEvent) {
    e.preventDefault();
    const next: Record<string, string> = {};
    for (const f of fields) {
      const err = validateDemoField(f, values[f.name] ?? "");
      if (err) next[f.name] = err;
    }
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    // Demo only: discard everything that was typed.
    setValues({});
    setDone(true);
    onSuccess?.();
  }

  if (done) {
    return (
      <div role="status" className="rounded-lg border border-gold-deep/40 bg-card p-6 md:p-8">
        <CheckCircle2 className="size-8 text-primary" aria-hidden="true" />
        <h3 className="mt-3 text-3xl">{successTitle}</h3>
        <p className="mt-2 text-muted-foreground">{successBody}</p>
        <Button variant="outline" className="mt-5" onClick={() => setDone(false)}>
          Reset demo form
        </Button>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      noValidate
      className={columns ? "grid gap-5 sm:grid-cols-2" : "grid gap-5"}
    >
      {fields.map((f) => {
        const id = `${uid}-${f.name}`;
        const error = errors[f.name];
        const describedBy = error ? `${id}-error` : undefined;
        const wide = f.kind === "textarea" || f.kind === "photo";
        const set = (v: string) => setValues((prev) => ({ ...prev, [f.name]: v }));
        return (
          <div key={f.name} className={columns && wide ? "sm:col-span-2" : undefined}>
            {f.kind === "photo" ? (
              <div>
                <p className="text-sm font-medium">{f.label}</p>
                <div className="mt-2 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 rounded-md border border-dashed border-input bg-muted/60 p-4 text-sm text-muted-foreground">
                  <ImageOff className="size-5 shrink-0" aria-hidden="true" />
                  <p className="min-w-0">{f.note}</p>
                </div>
              </div>
            ) : (
              <>
                <Label htmlFor={id}>
                  {f.label}
                  {f.required ? null : (
                    <span className="font-normal text-muted-foreground"> (optional)</span>
                  )}
                </Label>
                {f.kind === "select" ? (
                  <Select value={values[f.name] ?? ""} onValueChange={set}>
                    <SelectTrigger
                      id={id}
                      className="mt-2 w-full bg-card"
                      aria-invalid={Boolean(error)}
                      aria-describedby={describedBy}
                    >
                      <SelectValue placeholder={f.placeholder ?? "Choose"} />
                    </SelectTrigger>
                    <SelectContent>
                      {f.options.map((o) => (
                        <SelectItem key={o} value={o}>
                          {o}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                ) : f.kind === "textarea" ? (
                  <Textarea
                    id={id}
                    rows={4}
                    className="mt-2 bg-card"
                    value={values[f.name] ?? ""}
                    maxLength={f.max ?? 1000}
                    placeholder={f.placeholder}
                    aria-invalid={Boolean(error)}
                    aria-describedby={describedBy}
                    onChange={(e) => set(e.target.value)}
                  />
                ) : (
                  <Input
                    id={id}
                    type={f.kind}
                    className="mt-2 bg-card"
                    value={values[f.name] ?? ""}
                    maxLength={f.max ?? 120}
                    placeholder={f.placeholder}
                    autoComplete={f.autoComplete ?? "off"}
                    aria-invalid={Boolean(error)}
                    aria-describedby={describedBy}
                    onChange={(e) => set(e.target.value)}
                  />
                )}
                {error ? (
                  <p id={`${id}-error`} className="mt-1.5 text-sm text-destructive">
                    {error}
                  </p>
                ) : null}
              </>
            )}
          </div>
        );
      })}
      <div className={columns ? "sm:col-span-2" : undefined}>
        <Button type="submit" size="lg" className="w-full sm:w-auto">
          {submitLabel}
        </Button>
        <p className="mt-3 text-xs text-muted-foreground">
          Demo form: nothing you type is sent, saved or shared. It is cleared as soon as you submit.
        </p>
      </div>
    </form>
  );
}
