import { Suspense } from "react";
import { desc, eq } from "drizzle-orm";
import { connection } from "next/server";
import OrdersDashboard from "@/app/orders-dashboard";
import { db, initializeVercelEphemeralDatabase } from "@/src/server/db";
import { orderItems, orders, products } from "@/src/server/db/schema";
import { DEMO_CUSTOMER } from "@/src/server/demo-customer";

export default function Home() {
  return <Suspense fallback={<div className="min-h-screen bg-[#f7f8f6] p-10 text-sm text-[#87948b]">Loading your orders…</div>}><OrdersPage /></Suspense>;
}

async function OrdersPage() {
  await connection();
  await initializeVercelEphemeralDatabase();
  const orderRows = await db
      .select({
        id: orders.id,
        productName: products.name,
        category: products.category,
        priceCents: orderItems.unitPriceCents,
        quantity: orderItems.quantity,
        imageTone: products.imageTone,
        status: orders.status,
        trackingStatus: orders.trackingStatus,
        orderedAt: orders.orderedAt,
        deliveredAt: orders.deliveredAt,
      })
      .from(orders)
      .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
      .innerJoin(products, eq(products.id, orderItems.productId))
      .where(eq(orders.customerId, DEMO_CUSTOMER.id))
      .orderBy(desc(orders.orderedAt));

  return (
    <OrdersDashboard
      customerName={DEMO_CUSTOMER.name}
      orders={orderRows}
    />
  );
}
