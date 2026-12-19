/**
 * @param {import("@libsql/client").Client} client
 */
export async function seedDemoData(client) {
  const dateDaysAgo = (days) => {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - days);
    return date.toISOString();
  };

  const products = [
    ["p01", "Cloud-knit lounge set", "Apparel", 6800, false, "rose"],
    ["p02", "Everyday cotton tee", "Apparel", 2400, false, "blue"],
    ["p03", "Monogram perfume bottle", "Beauty", 5400, true, "peach"],
    ["p04", "Wireless comfort earbuds", "Electronics", 8990, false, "lavender"],
    ["p05", "Personalized soft briefs", "Intimates", 3200, true, "mint"],
    ["p06", "Ceramic pour-over set", "Home", 4600, false, "sand"],
    ["p07", "Everyday crossbody bag", "Accessories", 7200, false, "rose"],
    ["p08", "Vitamin C glow serum", "Beauty", 3800, false, "peach"],
    ["p09", "Relaxed linen shirt", "Apparel", 5900, false, "blue"],
    ["p10", "Sculpted water bottle", "Home", 2800, false, "mint"],
    ["p11", "Signature scent discovery set", "Beauty", 6500, false, "lavender"],
    ["p12", "Canvas weekend tote", "Accessories", 4200, false, "sand"],
    ["p13", "Ribbed lounge shorts", "Apparel", 3500, false, "rose"],
    ["p14", "Contour travel case", "Accessories", 4900, false, "blue"],
    ["p15", "Custom name fragrance", "Beauty", 7800, true, "peach"],
    ["p16", "Soft-touch sleep mask", "Accessories", 1900, false, "lavender"],
    ["p17", "Compact desk lamp", "Home", 6400, false, "sand"],
    ["p18", "Daily hydration duo", "Beauty", 3100, false, "mint"],
    ["p19", "Relaxed-fit denim", "Apparel", 8400, false, "blue"],
    ["p20", "Travel-size fragrance trio", "Beauty", 4400, false, "peach"],
  ];

  const orders = [
    ["ORD-20481", 3, "Delivered", "Delivered · left at your door"],
    ["ORD-20472", 10, "Delivered", "Delivered · handed to resident"],
    ["ORD-20460", 2, "Delivered", "Delivered · left at reception"],
    ["ORD-20454", 0, "Delayed", "In transit · carrier delay"],
    ["ORD-20448", 0, "Ordered", "Preparing your order"],
    ["ORD-20436", 16, "Returned", "Return received · completed"],
    ["ORD-20429", 22, "Refunded", "Refund recorded · order closed"],
    ["ORD-20418", 5, "Delivered", "Delivered · parcel locker"],
    ["ORD-20402", 0, "Delayed", "In transit · arriving late"],
    ["ORD-20394", 8, "Delivered", "Delivered · handed to resident"],
    ["ORD-20381", 0, "Ordered", "Preparing your order"],
    ["ORD-20377", 31, "Returned", "Return received · completed"],
    ["ORD-20365", 4, "Delivered", "Delivered · left at your door"],
    ["ORD-20358", 45, "Refunded", "Refund recorded · order closed"],
    ["ORD-20341", 0, "Delayed", "In transit · weather disruption"],
    ["ORD-20327", 12, "Delivered", "Delivered · parcel locker"],
    ["ORD-20311", 1, "Delivered", "Delivered · left at your door"],
    ["ORD-20298", 0, "Ordered", "Preparing your order"],
    ["ORD-20283", 18, "Delivered", "Delivered · handed to resident"],
    ["ORD-20269", 7, "Delivered", "Delivered · left at your door"],
  ];

  const statements = [
    {
      sql: "INSERT INTO customers (id, name, email, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET name = excluded.name, email = excluded.email",
      args: ["customer-demo", "Alex Morgan", "alex.morgan@example.com", new Date().toISOString()],
    },
    ...products.map(([id, name, category, priceCents, personalized, imageTone]) => ({
      sql: "INSERT OR IGNORE INTO products (id, name, category, price_cents, is_personalized, image_tone) VALUES (?, ?, ?, ?, ?, ?)",
      args: [id, name, category, priceCents, personalized ? 1 : 0, imageTone],
    })),
    ...orders.map(([id, deliveredDaysAgo, status, trackingStatus], index) => {
      const deliveredAt = ["Delivered", "Returned", "Refunded"].includes(status)
        ? dateDaysAgo(deliveredDaysAgo)
        : null;
      const orderedAt = dateDaysAgo(deliveredAt ? deliveredDaysAgo + 4 : index + 1);
      return {
        sql: "INSERT OR IGNORE INTO orders (id, customer_id, ordered_at, delivered_at, status, tracking_status) VALUES (?, ?, ?, ?, ?, ?)",
        args: [id, "customer-demo", orderedAt, deliveredAt, status, trackingStatus],
      };
    }),
    ...orders.map(([orderId], index) => ({
      sql: "INSERT OR IGNORE INTO order_items (order_id, product_id, quantity, unit_price_cents) VALUES (?, ?, ?, ?)",
      args: [orderId, products[index][0], 1, products[index][3]],
    })),
  ];

  await client.batch(statements, "write");
  return orders.length;
}

/**
 * @param {import("@libsql/client").Client} client
 */
export async function seedPolicyDocuments(client) {
  const now = new Date().toISOString();
  const policies = [
    ["returns-standard", "Standard returns", "Customer Returns Policy · section 1", "Normal, non-personalized products may be returned within 7 calendar days after delivery. The order must be delivered and the request must be within the 7-day window. After 7 days, change-of-mind returns are not accepted. Already returned or refunded orders cannot start a second return."],
    ["returns-personalized", "Personalized product returns", "Customer Returns Policy · section 2", "Personalized or customized products, including personalized underwear and customized perfume bottles, are not eligible for change-of-mind returns. If a personalized product arrived damaged or defective, collect a description and offer a support assessment. Do not deny support based only on personalization."],
    ["refund-approval", "Refund review and approval", "Refunds and adjustments Policy · section 3", "A support agent may collect the reason and order details and submit a refund request for human review. The agent must never issue, approve, or claim to process a refund. After successful persistence, tell the customer the request is waiting for approval. Do not promise an outcome or timeline."],
    ["damaged-items", "Damaged or defective items", "Product care and issues Policy · section 4", "When a customer reports a damaged or defective item, apologize, collect a clear description, and create a support or replacement request for assessment. Personalized items can be assessed when damaged or defective. Do not claim a replacement or refund has been approved."],
  ];

  await client.batch(policies.map(([id, title, source, content]) => ({
    sql: "INSERT INTO policy_documents (id, title, source, version, content, effective_at, enabled, created_at) VALUES (?, ?, ?, '1.0', ?, '2026-01-01T00:00:00.000Z', 1, ?) ON CONFLICT(id) DO UPDATE SET title = excluded.title, source = excluded.source, content = excluded.content, enabled = 1",
    args: [id, title, source, content, now],
  })), "write");
  return policies.length;
}
