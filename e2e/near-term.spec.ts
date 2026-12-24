import { expect, test, type Page } from "@playwright/test";
import { describeItem, imageFile, signUp, uniqueEmail } from "./helpers";

async function threePieces(page: Page) {
  await page.goto("/app/wardrobe/new");
  await page
    .locator('input[type="file"]')
    .setInputFiles([
      await imageFile("tee.jpg", { r: 240, g: 240, b: 235 }),
      await imageFile("jeans.jpg", { r: 74, g: 99, b: 133 }),
      await imageFile("shoes.jpg", { r: 30, g: 30, b: 30 }),
    ]);
  await describeItem(page, "Item 1 of 3", {
    name: "Plain white tee",
    category: "tops",
    subcategory: "t_shirt",
    color: "White",
  });
  await describeItem(page, "Item 2 of 3", {
    name: "Blue jeans",
    category: "bottoms",
    subcategory: "jeans",
    color: "Denim blue",
  });
  await describeItem(page, "Item 3 of 3", {
    name: "Black sneakers",
    category: "footwear",
    subcategory: "sneakers",
    color: "Black",
  });
  await expect(page.getByText("3 items added to your wardrobe")).toBeVisible();
}

test("plan and log outfits on the calendar, then see wear history", async ({ page }) => {
  await signUp(page, uniqueEmail("calendar"));
  await page.getByRole("button", { name: /Skip for now/ }).click();

  // Empty states first.
  await page.goto("/app/calendar");
  await expect(page.getByRole("heading", { name: "Save an outfit first" })).toBeVisible();
  await page.goto("/app/insights");
  await expect(page.getByRole("heading", { name: "A few more pieces first" })).toBeVisible();

  await threePieces(page);
  await page.goto("/app/outfits");
  await page.getByRole("button", { name: "Save", exact: true }).first().click();
  await expect(page).toHaveURL(/\/app\/outfits\/[0-9a-f-]{36}\?saved=1/);
  await expect(page.getByText("Not logged as worn yet.")).toBeVisible();

  // Log it as worn today from the outfit page.
  await page.getByText("Plan this outfit or log that you wore it").click();
  await page.getByLabel("Status").selectOption("worn");
  await page.getByRole("button", { name: "Log as worn" }).click();
  await expect(page.getByText("Logged as worn.")).toBeVisible();
  await expect(page.getByText(/Worn 1 time, most recently/)).toBeVisible();

  // The calendar shows it and counts the day; a duplicate is refused.
  await page.goto("/app/calendar");
  await expect(page.getByText("1 day logged as worn this month.")).toBeVisible();
  const panel = page.getByRole("region", { name: /Today/ });
  await expect(panel.getByRole("listitem").getByText("Worn", { exact: true })).toBeVisible();
  await panel.getByLabel("Outfit").selectOption({ index: 1 });
  await panel.getByLabel("Status").selectOption("worn");
  await panel.getByRole("button", { name: "Log as worn" }).click();
  await expect(
    page.getByText("That outfit is already on the calendar for that day."),
  ).toBeVisible();

  // Item pages show wear counts.
  await page.goto("/app/wardrobe");
  await page
    .getByRole("link", { name: /Blue jeans/ })
    .first()
    .click();
  await expect(page.getByText(/Worn 1 time, most recently/)).toBeVisible();

  // Removing the entry clears the history.
  await page.goto("/app/calendar");
  await page.getByRole("button", { name: "Remove from calendar" }).first().click();
  await expect(page.getByText("Nothing logged as worn this month yet.")).toBeVisible();
});

test("avatar profile needs consent, and photo and measurements can be deleted", async ({
  page,
}) => {
  await signUp(page, uniqueEmail("avatar"));
  await page.getByRole("button", { name: /Skip for now/ }).click();
  await page.goto("/app/avatar");
  await expect(page.getByRole("heading", { name: "Before you start" })).toBeVisible();
  await page.getByRole("button", { name: "Create my avatar profile" }).click();
  await expect(page.getByText("Tick the box to continue.")).toBeVisible();
  await page.getByLabel(/I've read this notice/).check();
  await page.getByRole("button", { name: "Create my avatar profile" }).click();
  await expect(page.getByRole("heading", { name: "Reference photo" })).toBeVisible();
  await expect(page.getByText("Not available yet")).toBeVisible();

  await page
    .getByLabel("Choose a reference photo")
    .setInputFiles(await imageFile("me.jpg", { r: 200, g: 180, b: 160 }));
  await expect(page.getByText("Reference photo saved.")).toBeVisible();
  await expect(page.getByRole("img", { name: "Your reference photo" })).toBeVisible();

  await page.getByLabel("Height (cm)").fill("3");
  await page.getByRole("button", { name: "Save measurements" }).click();
  await expect(page.getByText(/Enter a value between 50 and 250 cm/)).toBeVisible();
  await page.getByLabel("Height (cm)").fill("170");
  await page.getByRole("button", { name: "Save measurements" }).click();
  await expect(page.getByText("Measurements saved.")).toBeVisible();

  await page.getByRole("button", { name: "Delete avatar profile" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByRole("heading", { name: "Before you start" })).toBeVisible();
});

test("AI features and weather explain their state honestly", async ({ page }) => {
  await signUp(page, uniqueEmail("ai-off"));
  await page.getByRole("button", { name: /Skip for now/ }).click();
  await page.goto("/app/stylist");
  await expect(page.getByRole("heading", { name: "The AI stylist isn't set up" })).toBeVisible();
  await page.goto("/app/settings");
  await expect(page.getByText(/No AI provider is configured on this server/)).toBeVisible();
  await expect(page.getByText("No weather location set.")).toBeVisible();
  await page.goto("/app/outfits?weather=1");
  await expect(page.getByText("Set a city for weather")).toBeVisible();
});

test("mobile More menu reaches the new sections @mobile", async ({ page }) => {
  await signUp(page, uniqueEmail("more"));
  await page.getByRole("button", { name: /Skip for now/ }).click();
  const nav = page.getByRole("navigation", { name: "Primary" }).last();
  await nav.getByRole("link", { name: "More" }).click();
  await expect(page).toHaveURL(/\/app\/more/);
  await page.getByRole("link", { name: /Insights/ }).click();
  await expect(page.getByRole("heading", { name: "Insights", level: 1 })).toBeVisible();
  await expect(nav.getByRole("link", { name: "More" })).toHaveAttribute("aria-current", "page");
  await nav.getByRole("link", { name: "Calendar" }).click();
  await expect(page.getByRole("heading", { name: "Calendar", level: 1 })).toBeVisible();
});
