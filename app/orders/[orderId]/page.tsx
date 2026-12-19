import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { db, initializeVercelEphemeralDatabase } from "@/src/server/db";
import {
  orderItems,
  orders,
  policyDocuments,
  products,
} from "@/src/server/db/schema";
import { DEMO_CUSTOMER } from "@/src/server/demo-customer";
import { checkReturnEligibility } from "@/src/server/domain/return-eligibility";

export default function OrderDetailPage(props: PageProps<"/orders/[orderId]">) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f7f8f6] p-10 text-sm text-[#87948b]">
          Loading order details…
        </div>
      }
    >
      <OrderDetailContent {...props} />
    </Suspense>
  );
}

async function OrderDetailContent({ params }: PageProps<"/orders/[orderId]">) {
  await connection();
  await initializeVercelEphemeralDatabase();
  const { orderId } = await params;
  const [row] = await db
    .select({
      orderId: orders.id,
      orderStatus: orders.status,
      trackingStatus: orders.trackingStatus,
      orderedAt: orders.orderedAt,
      deliveredAt: orders.deliveredAt,
      productId: products.id,
      productName: products.name,
      category: products.category,
      priceCents: orderItems.unitPriceCents,
      quantity: orderItems.quantity,
      imageTone: products.imageTone,
      description: products.description,
      isPersonalized: products.isPersonalized,
    })
    .from(orders)
    .innerJoin(orderItems, eq(orderItems.orderId, orders.id))
    .innerJoin(products, eq(products.id, orderItems.productId))
    .where(and(eq(orders.id, orderId), eq(orders.customerId, DEMO_CUSTOMER.id)))
    .limit(1);

  if (!row) notFound();

  const eligibility = checkReturnEligibility({
    orderStatus: row.orderStatus,
    deliveredAt: row.deliveredAt,
    isPersonalized: row.isPersonalized,
  });
  const [policy] = await db
    .select({
      title: policyDocuments.title,
      source: policyDocuments.source,
      content: policyDocuments.content,
    })
    .from(policyDocuments)
    .where(eq(policyDocuments.id, eligibility.policyId))
    .limit(1);
  const supportUrl = `/support?orderId=${encodeURIComponent(row.orderId)}&productId=${encodeURIComponent(row.productId)}`;

  return (
    <main className="min-h-screen bg-[#f7f8f6] px-5 py-8 text-[#1e2825] sm:px-8 sm:py-12">
      <div className="mx-auto max-w-[1080px]">
        <Link
          href="/"
          className="text-[12px] font-medium text-[#748178] hover:text-[#344b3d]"
        >
          ← Back to orders
        </Link>
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.1fr_0.9fr]">
          <section className="rounded-[28px] border border-[#e5eae6] bg-white p-5 shadow-[0_8px_32px_rgba(28,49,37,0.04)] sm:p-8">
            <div
              className={`grid aspect-[1.2/1] place-items-center overflow-hidden rounded-[22px] bg-gradient-to-br ${toneClass(row.imageTone)}`}
            >
              <div className="grid h-40 w-40 place-items-center rounded-[38%] border border-white/70 bg-white/25 text-[13px] font-semibold tracking-[0.25em] text-slate-600/70 shadow-xl">
                PRODUCT
              </div>
            </div>
            <div className="mt-7 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#849087]">
                  {row.category}
                  {row.isPersonalized ? " · Personalized" : ""}
                </p>
                <h1 className="mt-2 text-[30px] font-semibold leading-tight tracking-[-0.05em]">
                  {row.productName}
                </h1>
              </div>
              <p className="text-[20px] font-semibold tracking-[-0.04em]">
                {formatPrice(row.priceCents)}
              </p>
            </div>
            <p className="mt-3 max-w-xl text-[13px] leading-6 text-[#78847d]">
              {row.description}
            </p>
            <div className="mt-7 grid grid-cols-2 gap-3 rounded-2xl bg-[#f7f9f7] p-4 text-[12px]">
              <Detail label="Order ID" value={row.orderId} />
              <Detail label="Quantity" value={String(row.quantity)} />
              <Detail label="Order date" value={formatDate(row.orderedAt)} />
              <Detail
                label="Delivery date"
                value={
                  row.deliveredAt
                    ? formatDate(row.deliveredAt)
                    : "Not delivered yet"
                }
              />
            </div>
          </section>

          <aside className="space-y-4">
            <section className="rounded-[28px] border border-[#e5eae6] bg-white p-6 shadow-[0_8px_32px_rgba(28,49,37,0.04)] sm:p-7">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8b978f]">
                Order tracking
              </p>
              <div className="mt-4 flex items-start gap-3">
                <span className="mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#eaf1eb] text-[#53715c]">
                  <svg
                    viewBox="0 0 20 20"
                    className="h-4 w-4"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    aria-hidden="true"
                  >
                    <path d="M3 6.5 10 3l7 3.5v7L10 17l-7-3.5v-7Z" />
                    <path d="m3.4 6.7 6.6 3.4 6.6-3.4M10 10v7" />
                  </svg>
                </span>
                <div>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusClass(row.orderStatus)}`}
                  >
                    {row.orderStatus}
                  </span>
                  <p className="mt-2 text-[14px] font-medium">
                    {row.trackingStatus}
                  </p>
                  <p className="mt-1 text-[11px] text-[#99a39c]">
                    {row.deliveredAt
                      ? `Delivered ${formatDate(row.deliveredAt)}`
                      : `Ordered ${formatDate(row.orderedAt)}`}
                  </p>
                </div>
              </div>
            </section>

            <section className="rounded-[28px] border border-[#e5eae6] bg-white p-6 shadow-[0_8px_32px_rgba(28,49,37,0.04)] sm:p-7">
              <div className="flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8b978f]">
                  Return eligibility
                </p>
                <span
                  className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${eligibility.eligible ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}
                >
                  {eligibility.eligible ? "Eligible" : "Not eligible"}
                </span>
              </div>
              <p className="mt-3 text-[13px] leading-6 text-[#5f6d64]">
                {eligibility.reason}
              </p>
              <div className="mt-4 rounded-2xl bg-[#f7f9f7] p-4">
                <p className="text-[11px] font-semibold text-[#55685b]">
                  {policy?.title ?? "Applicable return policy"}
                </p>
                <p className="mt-2 text-[11px] leading-5 text-[#7e8981]">
                  {policy?.content ?? eligibility.reason}
                </p>
                <p className="mt-2 text-[10px] text-[#a2aaa4]">
                  Policy source: {policy?.source ?? "Customer Returns Policy"}
                </p>
              </div>
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {eligibility.eligible ? (
                  <Link
                    href={`${supportUrl}&start=return`}
                    className="inline-flex h-11 items-center justify-center rounded-full bg-[#253a32] px-5 text-[12px] font-semibold text-white transition hover:bg-[#334c41]"
                  >
                    Return product
                  </Link>
                ) : (
                  <button
                    disabled
                    className="h-11 cursor-not-allowed rounded-full bg-[#e7ebe7] px-5 text-[12px] font-semibold text-[#929d95]"
                  >
                    Return product
                  </button>
                )}
                <Link
                  href={supportUrl}
                  className="inline-flex h-11 items-center justify-center rounded-full border border-[#dce4dd] bg-white px-5 text-[12px] font-semibold text-[#42584a] transition hover:bg-[#f6f9f6]"
                >
                  Chat with Agent
                </Link>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </main>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#9aa49d]">
        {label}
      </p>
      <p className="mt-1 truncate font-medium text-[#45534a]">{value}</p>
    </div>
  );
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "long",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(value));
}

function formatPrice(cents: number) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

function statusClass(status: string) {
  return (
    (
      {
        Delivered: "bg-emerald-50 text-emerald-800",
        Delayed: "bg-amber-50 text-amber-800",
        Ordered: "bg-slate-100 text-slate-700",
        Returned: "bg-violet-50 text-violet-800",
        Refunded: "bg-sky-50 text-sky-800",
      } as Record<string, string>
    )[status] ?? "bg-slate-100 text-slate-700"
  );
}

function toneClass(tone: string) {
  return (
    (
      {
        rose: "from-[#f6dfe0] to-[#f0c8ce]",
        blue: "from-[#dce7f3] to-[#b9cce2]",
        peach: "from-[#f7e2d5] to-[#efc7ae]",
        lavender: "from-[#e7e2f3] to-[#cbc4e3]",
        mint: "from-[#dcebe3] to-[#bfd9ca]",
        sand: "from-[#ece5d7] to-[#d7c9ae]",
      } as Record<string, string>
    )[tone] ?? "from-[#e7e2f3] to-[#cbc4e3]"
  );
}
