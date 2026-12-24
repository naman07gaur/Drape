import { expect, type Page } from "@playwright/test";
import sharp from "sharp";

export async function imageFile(name: string, color: { r: number; g: number; b: number }) {
  const buffer = await sharp({
    create: { width: 480, height: 600, channels: 3, background: color },
  })
    .jpeg()
    .toBuffer();
  return { name, mimeType: "image/jpeg", buffer };
}

export function uniqueEmail(label: string) {
  return `e2e-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@drape.test`;
}

export async function signUp(page: Page, email: string, password = "correct-horse-battery") {
  await page.goto("/signup");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/app\/welcome/);
}

export async function signOut(page: Page) {
  const button = page.getByRole("button", { name: "Sign out" });
  await button.click();
  await expect(page).toHaveURL(/\/login\?reason=signed_out/);
}

/** Fill the details step for the current upload. */
export async function describeItem(
  page: Page,
  step: string,
  d: { name: string; category: string; subcategory?: string; color?: string; occasion?: string },
) {
  // Wait for this upload's form (the previous one is replaced after saving).
  const form = page.locator("form", { has: page.getByText(step, { exact: true }) });
  await expect(form).toBeVisible();
  await form.getByLabel("Name").fill(d.name);
  await form.getByLabel("Category").selectOption(d.category);
  if (d.subcategory) await form.getByLabel("Type").selectOption(d.subcategory);
  if (d.color)
    await form
      .getByRole("group", { name: /Colours/ })
      .getByText(d.color, { exact: true })
      .click();
  if (d.occasion)
    await form
      .getByRole("group", { name: /Occasions/ })
      .getByText(d.occasion, { exact: true })
      .click();
  await form.getByRole("button", { name: "Save item" }).click();
}
