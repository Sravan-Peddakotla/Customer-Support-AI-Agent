import { expect, test } from "@playwright/test";

test.describe.serial("customer support portal", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
  });

  test("opens the sample orders without a sign-in step", async ({ page }) => {
    await expect(page.getByRole("heading", { name: "A little something, on its way." })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign out" })).toHaveCount(0);
  });

  test("shows the seeded order dashboard with search and status filters", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "A little something, on its way." })).toBeVisible();
    await expect(page.getByText("Your orders")).toBeVisible();
    await expect(page.getByRole("link", { name: "Cloud-knit lounge set" })).toBeVisible();
    await page.getByPlaceholder("Search orders or products").fill("Cloud-knit");
    await expect(page.getByRole("link", { name: "Cloud-knit lounge set" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Everyday cotton tee" })).toHaveCount(0);
    await page.getByPlaceholder("Search orders or products").fill("");
    await page.getByRole("button", { name: "Delayed", exact: true }).click();
    await expect(page.getByText("In transit · carrier delay")).toBeVisible();
  });

  test("allows a normal product delivered 3 days ago", async ({ page }) => {
    await page.goto("/orders/ORD-20481");
    await expect(page.getByText("Eligible", { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: "Return product" })).toBeEnabled();
  });

  test("denies a normal product delivered 10 days ago", async ({ page }) => {
    await page.goto("/orders/ORD-20472");
    await expect(page.getByText("Not eligible", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Return product" })).toBeDisabled();
    await expect(page.getByText("The 7-day return window has passed for this order.")).toBeVisible();
  });

  test("denies a personalized change-of-mind return", async ({ page }) => {
    await page.goto("/orders/ORD-20460");
    await expect(page.getByText("Not eligible", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: "Chat now" }).click();
    await page.getByLabel("Message to support").fill("I’d like to return this product");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByLabel("Conversation messages").getByText(/not eligible for change-of-mind returns/)).toBeVisible();
  });

  test("collects damage details and creates an assessment request", async ({ page }) => {
    await page.goto("/support?orderId=ORD-20460&productId=p03");
    await page.getByLabel("Message to support").fill("This personalized bottle arrived damaged with a cracked cap.");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(/recorded the issue for assessment/)).toBeVisible();
    await expect(page.getByText(/submitted for review/)).toBeVisible();
  });

  test("asks for the return reason without a retention offer", async ({ page }) => {
    await page.goto("/orders/ORD-20481");
    await page.getByRole("link", { name: "Return product" }).click();
    const input = page.getByLabel("Message to support");
    await expect(input).toHaveValue("I’d like to return this product.");
    await page.getByRole("button", { name: "Send" }).click();
    const conversation = page.getByLabel("Conversation messages");
    await expect(conversation.getByText(/reason|why.*return|return.*why/i)).toBeVisible();
    await expect(conversation).not.toContainText(/keep the product|keep the item/);
    await input.fill("It doesn’t fit comfortably");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(conversation.getByText(/prices may increase/i)).toBeVisible();
    await input.fill("Yes");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(conversation.getByText(/packaging covers and labels/i)).toBeVisible();
    await input.fill("Yes, I kept them");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(/Your return request is saved/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/Your return request is saved/)).toBeVisible();
    await expect(page.getByLabel("Conversation messages")).not.toContainText(/keep the product|keep the item/);
  });

  test("collects refund reason and stops at WAITING_FOR_APPROVAL", async ({ page }) => {
    await page.goto("/support?orderId=ORD-20472&productId=p02");
    const input = page.getByLabel("Message to support");
    await input.fill("I need a refund");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(/What’s the reason you’re requesting a refund/)).toBeVisible();
    await input.fill("The charge was duplicated on my card");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(/WAITING_FOR_APPROVAL/)).toBeVisible();
    await expect(page.getByText(/can’t say whether it will be approved/)).toBeVisible();
  });

  test("asks for missing return information without creating a request", async ({ page }) => {
    await page.goto("/support?orderId=ORD-20365&productId=p13");
    const input = page.getByLabel("Message to support");
    await input.fill("I want to return this");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByLabel("Conversation messages").getByText(/reason|why.*return|return.*why/i)).toBeVisible();
    await expect(page.getByText(/Your return request is saved/)).toHaveCount(0);
  });

  test("restores history on refresh and keeps product threads separate", async ({ page }) => {
    await page.goto("/support?orderId=ORD-20481&productId=p01");
    const firstThread = await page.getByText(/^Thread /).innerText();
    await page.getByLabel("Message to support").fill("Where is my order?");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(/is delivered · left at your door/)).toBeVisible();
    await page.reload();
    await expect(page.getByLabel("Conversation messages").getByText("Where is my order?")).toBeVisible();
    await page.goto("/support?orderId=ORD-20472&productId=p02");
    const secondThread = await page.getByText(/^Thread /).innerText();
    expect(secondThread).not.toBe(firstThread);
  });

  test("falls back gracefully when the model provider is unavailable", async ({ page }) => {
    await page.goto("/support?orderId=ORD-20418&productId=p08");
    await page.getByLabel("Message to support").fill("Hello, can you help me?");
    await page.getByRole("button", { name: "Send" }).click();
    await expect(page.getByText(/I’m here to help with your Vitamin C glow serum/)).toBeVisible();
  });
});
