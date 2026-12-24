"use client";

import { useState } from "react";
import { ChoiceChips } from "@/components/ui/choice-chips";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import {
  CATEGORIES,
  COLORS,
  CURRENCIES,
  OCCASIONS,
  PATTERNS,
  SEASONS,
  STYLES,
  getCategory,
} from "@/domain/taxonomy";
import type { WardrobeItem } from "@/server/services/wardrobe";

type Errors = Record<string, string[] | undefined> | undefined;

/** Shared create/edit fields. Field names match wardrobeItemFields in domain/schemas. */
export function ItemFields({
  item,
  errors,
  idPrefix = "item",
}: {
  item?: Partial<WardrobeItem>;
  errors?: Errors;
  idPrefix?: string;
}) {
  const [category, setCategory] = useState<string>(item?.category ?? "");
  const subcategories = category ? (getCategory(category)?.subcategories ?? []) : [];
  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <div className="space-y-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Name"
          htmlFor={id("name")}
          error={errors?.name}
          className="sm:col-span-2"
          hint="For example, “Navy linen shirt”."
        >
          <Input
            id={id("name")}
            name="name"
            required
            maxLength={120}
            defaultValue={item?.name ?? ""}
            aria-invalid={!!errors?.name}
          />
        </Field>
        <Field label="Category" htmlFor={id("category")} error={errors?.category}>
          <Select
            id={id("category")}
            name="category"
            required
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-invalid={!!errors?.category}
          >
            <option value="" disabled>
              Choose a category
            </option>
            {CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Type" htmlFor={id("subcategory")} optional error={errors?.subcategory}>
          <Select
            id={id("subcategory")}
            name="subcategory"
            key={category}
            defaultValue={item?.category === category ? (item?.subcategory ?? "") : ""}
            disabled={!category}
          >
            <option value="">{category ? "Not specified" : "Choose a category first"}</option>
            {subcategories.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <ChoiceChips
        name="colors"
        legend="Colours"
        optional
        hint="Pick the main colour first. Up to four."
        options={COLORS}
        defaultValue={item?.colors}
        error={errors?.colors}
      />
      <ChoiceChips
        name="seasons"
        legend="Seasons"
        optional
        options={SEASONS}
        defaultValue={item?.seasons}
        error={errors?.seasons}
      />
      <ChoiceChips
        name="occasions"
        legend="Occasions"
        optional
        options={OCCASIONS}
        defaultValue={item?.occasions}
        error={errors?.occasions}
      />
      <ChoiceChips
        name="style_tags"
        legend="Style"
        optional
        options={STYLES}
        defaultValue={item?.styleTags}
        error={errors?.style_tags}
      />

      <details
        className="group border-line bg-card rounded-md border"
        open={Boolean(
          item?.pattern || item?.material || item?.brand || item?.purchasePrice || item?.notes,
        )}
      >
        <summary className="cursor-pointer list-none px-4 py-3 text-sm font-medium marker:hidden">
          More details{" "}
          <span className="text-muted font-normal">(pattern, material, brand, price, notes)</span>
        </summary>
        <div className="border-line grid gap-5 border-t p-4 sm:grid-cols-2">
          <Field label="Pattern" htmlFor={id("pattern")} optional error={errors?.pattern}>
            <Select id={id("pattern")} name="pattern" defaultValue={item?.pattern ?? ""}>
              <option value="">Not specified</option>
              {PATTERNS.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label="Material"
            htmlFor={id("material")}
            optional
            error={errors?.material}
            hint="Leave blank if you're not sure."
          >
            <Input
              id={id("material")}
              name="material"
              maxLength={80}
              defaultValue={item?.material ?? ""}
            />
          </Field>
          <Field label="Brand" htmlFor={id("brand")} optional error={errors?.brand}>
            <Input id={id("brand")} name="brand" maxLength={80} defaultValue={item?.brand ?? ""} />
          </Field>
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <Field
              label="Price paid"
              htmlFor={id("purchase_price")}
              optional
              error={errors?.purchase_price}
            >
              <Input
                id={id("purchase_price")}
                name="purchase_price"
                inputMode="decimal"
                type="number"
                min={0}
                step="0.01"
                defaultValue={item?.purchasePrice ?? ""}
              />
            </Field>
            <Field label="Currency" htmlFor={id("currency")} error={errors?.currency}>
              <Select id={id("currency")} name="currency" defaultValue={item?.currency ?? ""}>
                <option value="">—</option>
                {CURRENCIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field
            label="Notes"
            htmlFor={id("notes")}
            optional
            error={errors?.notes}
            className="sm:col-span-2"
          >
            <Textarea
              id={id("notes")}
              name="notes"
              maxLength={2000}
              defaultValue={item?.notes ?? ""}
            />
          </Field>
        </div>
      </details>
    </div>
  );
}

/** Current values of an ItemFields form, so it can be re-rendered without losing input. */
export function readItemDraft(form: HTMLFormElement): Partial<WardrobeItem> {
  const fd = new FormData(form);
  const text = (k: string) => {
    const v = fd.get(k);
    return typeof v === "string" && v.trim() ? v : null;
  };
  const list = (k: string) => fd.getAll(k).filter((v): v is string => typeof v === "string");
  const price = text("purchase_price");
  return {
    name: text("name") ?? "",
    category: text("category") ?? "",
    subcategory: text("subcategory"),
    colors: list("colors"),
    pattern: text("pattern"),
    seasons: list("seasons"),
    occasions: list("occasions"),
    styleTags: list("style_tags"),
    material: text("material"),
    brand: text("brand"),
    purchasePrice: price === null ? null : Number(price),
    currency: text("currency"),
    notes: text("notes"),
  };
}
