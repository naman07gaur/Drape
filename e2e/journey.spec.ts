import { expect, test } from "@playwright/test";
import { describeItem, imageFile, signOut, signUp, uniqueEmail } from "./helpers";

test("public landing and protected routes", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Your wardrobe");
  await page.goto("/app/wardrobe");
  await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Fwardrobe/);
  const res = await page.request.post("/api/media/upload", {
    headers: { origin: "http://localhost:3100" },
    multipart: { file: { name: "x.jpg", mimeType: "image/jpeg", buffer: Buffer.from("x") } },
  });
  expect(res.status()).toBe(401);
});

test("wardrobe → outfit journey, and another user cannot see it", async ({ page, browser }) => {
  const email = uniqueEmail("owner");
  await signUp(page, email);

  // Onboarding is optional.
  await page.getByRole("button", { name: /Skip for now/ }).click();
  await expect(page).toHaveURL(/\/app\/wardrobe/);
  await expect(page.getByRole("heading", { name: "Add your first items" })).toBeVisible();

  // Add three items in one go, with visible progress and a details step each.
  await page.goto("/app/wardrobe/new");
  await page
    .locator('input[type="file"]')
    .setInputFiles([
      await imageFile("shirt.jpg", { r: 31, g: 42, b: 68 }),
      await imageFile("chinos.jpg", { r: 214, g: 196, b: 165 }),
      await imageFile("shoes.jpg", { r: 240, g: 240, b: 235 }),
    ]);
  await describeItem(page, "Item 1 of 3", {
    name: "E2E navy shirt",
    category: "tops",
    subcategory: "shirt",
    color: "Navy",
    occasion: "Work",
  });
  await describeItem(page, "Item 2 of 3", {
    name: "E2E stone chinos",
    category: "bottoms",
    subcategory: "chinos",
    color: "Beige",
    occasion: "Work",
  });
  await describeItem(page, "Item 3 of 3", {
    name: "E2E white sneakers",
    category: "footwear",
    subcategory: "sneakers",
    color: "White",
  });
  await expect(page.getByText("3 items added to your wardrobe")).toBeVisible();

  // Invalid uploads are rejected with a clear message (client pre-check and server sniffing).
  await page
    .locator('input[type="file"]')
    .setInputFiles({ name: "logo.svg", mimeType: "image/svg+xml", buffer: Buffer.from("<svg/>") });
  await expect(page.getByText(/Only JPEG, PNG and WebP images are supported/)).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "fake.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'),
  });
  await expect(page.getByText("fake.jpg didn't upload")).toBeVisible();
  await expect(page.getByText(/Only JPEG, PNG and WebP images are supported/).last()).toBeVisible();

  // Find it through search and filters.
  await page.goto("/app/wardrobe");
  const grid = page.getByRole("list", { name: "Wardrobe items" });
  await expect(grid.getByRole("listitem")).toHaveCount(3);
  await page.getByRole("searchbox", { name: /Search by name or notes/ }).fill("navy");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(grid.getByRole("listitem")).toHaveCount(1);
  await expect(grid).toContainText("E2E navy shirt");
  await page.goto("/app/wardrobe?category=bottoms&occasion=work");
  await expect(grid.getByRole("listitem")).toHaveCount(1);
  await expect(grid).toContainText("E2E stone chinos");
  await page.getByRole("link", { name: "Remove filter: Bottoms" }).click();
  await expect(grid.getByRole("listitem")).toHaveCount(2);
  await page.getByRole("link", { name: "Clear all" }).click();
  await expect(grid.getByRole("listitem")).toHaveCount(3);

  // Favourite toggles persist.
  await grid.getByRole("button", { name: "Add E2E navy shirt to favourites" }).click();
  const fav = grid.getByRole("button", { name: "Remove E2E navy shirt from favourites" });
  await expect(fav).toHaveAttribute("aria-pressed", "true");
  await expect(fav).toBeEnabled(); // server action finished
  await page.goto("/app/wardrobe?favorite=1");
  await expect(grid.getByRole("listitem")).toHaveCount(1);

  // Open item detail and keep its URL for the isolation check.
  await page.goto("/app/wardrobe");
  await grid.getByRole("link", { name: /E2E navy shirt/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "E2E navy shirt" })).toBeVisible();
  const itemUrl = page.url();
  const imageSrc = await page.locator("main img").first().getAttribute("src");
  expect(imageSrc).toContain("/storage/v1/object/sign/wardrobe/");

  // Build and save an outfit.
  await page.goto("/app/outfits/new");
  await page.getByRole("button", { name: "Add top" }).click();
  await page.getByRole("button", { name: "Choose E2E navy shirt" }).click();
  await page.getByRole("button", { name: "Add bottom" }).click();
  await page.getByRole("button", { name: "Choose E2E stone chinos" }).click();
  await page.getByLabel("Name").fill("E2E office look");
  await page.getByLabel("Occasion").selectOption("work");
  await page.getByRole("button", { name: "Save outfit" }).click();
  await expect(page).toHaveURL(/\/app\/outfits\/[0-9a-f-]{36}\?saved=1/);
  await expect(page.getByText("Outfit saved.")).toBeVisible();
  const outfitUrl = page.url().split("?")[0]!;

  // Reopen and edit: add footwear, rename.
  await page.goto(outfitUrl);
  await page.getByRole("link", { name: "Edit outfit" }).click();
  await page.getByRole("button", { name: "Add footwear" }).click();
  await page.getByRole("button", { name: "Choose E2E white sneakers" }).click();
  await page.getByLabel("Name").fill("E2E office look, finished");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(
    page.getByRole("heading", { level: 1, name: "E2E office look, finished" }),
  ).toBeVisible();
  await expect(page.getByRole("region", { name: "Pieces" }).getByRole("listitem")).toHaveCount(3);

  // Suggestions come from this wardrobe and can be dismissed.
  await page.goto("/app/outfits?occasion=work");
  await expect(page.getByText("Rule-based").first()).toBeVisible();
  await expect(page.getByText(/tagged for work/).first()).toBeVisible();

  // Dashboard reflects real data.
  await page.goto("/app");
  await expect(page.getByRole("link", { name: "3" }).first()).toBeVisible();

  // A second user can't reach the first user's item, outfit or files.
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await signUp(otherPage, uniqueEmail("intruder"));
  await otherPage.goto(itemUrl);
  await expect(
    otherPage.getByRole("heading", { name: "This isn't in your wardrobe" }),
  ).toBeVisible();
  await otherPage.goto(outfitUrl);
  await expect(
    otherPage.getByRole("heading", { name: "This isn't in your wardrobe" }),
  ).toBeVisible();
  await otherPage.goto("/app/wardrobe");
  await expect(otherPage.getByText("E2E navy shirt")).toHaveCount(0);
  // Unsigned path to the private object is refused even to a signed-in user.
  const unsigned = imageSrc!.replace("/object/sign/", "/object/").split("?")[0]!;
  const direct = await otherPage.request.get(unsigned);
  expect(direct.ok()).toBe(false);
  await other.close();

  // Signing out ends access.
  await signOut(page);
  await page.goto(outfitUrl);
  await expect(page).toHaveURL(/\/login/);
});

test("deleting an item leaves a removed placeholder in its outfit, then delete account", async ({
  page,
}) => {
  await signUp(page, uniqueEmail("deleter"));
  await page.getByRole("button", { name: /Skip for now/ }).click();
  await page.goto("/app/wardrobe/new");
  await page
    .locator('input[type="file"]')
    .setInputFiles([
      await imageFile("tee.jpg", { r: 120, g: 120, b: 120 }),
      await imageFile("jeans.jpg", { r: 70, g: 99, b: 133 }),
    ]);
  await describeItem(page, "Item 1 of 2", {
    name: "Temp tee",
    category: "tops",
    subcategory: "t_shirt",
  });
  await describeItem(page, "Item 2 of 2", {
    name: "Temp jeans",
    category: "bottoms",
    subcategory: "jeans",
  });
  await expect(page.getByText("2 items added")).toBeVisible();

  await page.goto("/app/outfits/new");
  await page.getByRole("button", { name: "Add top" }).click();
  await page.getByRole("button", { name: "Choose Temp tee" }).click();
  await page.getByRole("button", { name: "Add bottom" }).click();
  await page.getByRole("button", { name: "Choose Temp jeans" }).click();
  await page.getByRole("button", { name: "Save outfit" }).click();
  await expect(page.getByText("Outfit saved.")).toBeVisible();
  const outfitUrl = page.url().split("?")[0]!;

  await page.getByRole("link", { name: "Temp tee" }).click();
  const dialog = page.getByRole("dialog", { name: "Delete this item?" });
  // Retry until hydrated: a click before hydration has no handler yet.
  await expect(async () => {
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(dialog).toBeVisible({ timeout: 1000 });
  }).toPass();
  await expect(dialog).toContainText("It appears in 1 saved outfit");
  await dialog.getByRole("button", { name: "Delete item" }).click();
  await expect(page).toHaveURL(/notice=deleted/);

  await page.goto(outfitUrl);
  await expect(page.getByText("Some pieces are no longer in your wardrobe")).toBeVisible();
  await expect(page.getByText("Item removed from wardrobe")).toBeVisible();

  await page.goto("/app/settings");
  await page.getByLabel("Type DELETE to confirm").fill("DELETE");
  await page.getByRole("button", { name: "Permanently delete my account" }).click();
  await expect(page).toHaveURL(/reason=account_deleted/);
  await expect(page.getByText("Your account and wardrobe data have been deleted.")).toBeVisible();
});

test("mobile navigation and upload entry point @mobile", async ({ page }) => {
  await signUp(page, uniqueEmail("mobile"));
  await page.getByRole("button", { name: /Skip for now/ }).click();
  const nav = page.getByRole("navigation", { name: "Primary" }).last();
  await expect(nav).toBeVisible();
  await nav.getByRole("link", { name: "Outfits" }).click();
  await expect(page).toHaveURL(/\/app\/outfits/);
  await page.getByRole("link", { name: "Add item" }).first().click();
  await expect(page.getByText(/Choose photos/)).toBeVisible();
});

test("expired session and unconfigured AI provider are handled honestly", async ({ page }) => {
  await signUp(page, uniqueEmail("expiry"));
  await page.getByRole("button", { name: /Skip for now/ }).click();
  await page.goto("/app/wardrobe/new");
  await page
    .locator('input[type="file"]')
    .setInputFiles([await imageFile("one.jpg", { r: 10, g: 10, b: 10 })]);
  // No classifier configured: honest manual-entry message, no fake suggestions.
  await expect(page.getByText("AI tagging isn't set up on this server.")).toBeVisible();

  // Session disappears mid-flow: the upload explains it, and navigation redirects to sign-in.
  await page.context().clearCookies();
  await page
    .locator('input[type="file"]')
    .setInputFiles([await imageFile("two.jpg", { r: 20, g: 20, b: 20 })]);
  await expect(
    page.getByRole("alert").filter({ hasText: "Your session has ended" }).first(),
  ).toBeVisible();
  await page.goto("/app/outfits");
  await expect(page).toHaveURL(/\/login\?next=%2Fapp%2Foutfits/);
});
