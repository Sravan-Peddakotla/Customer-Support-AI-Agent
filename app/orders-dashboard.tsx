"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { OrderStatus } from "@/src/server/db/schema";

export type DashboardOrder = {
  id: string;
  productName: string;
  category: string;
  priceCents: number;
  quantity: number;
  imageTone: string;
  status: OrderStatus;
  trackingStatus: string;
  orderedAt: string;
  deliveredAt: string | null;
};

const filters = [
  "All orders",
  "Ordered",
  "Delayed",
  "Delivered",
  "Returned",
  "Refunded",
] as const;
type Filter = (typeof filters)[number];

const statusStyles: Record<OrderStatus, string> = {
  Ordered: "bg-slate-100 text-slate-700",
  Delayed: "bg-amber-50 text-amber-800",
  Delivered: "bg-emerald-50 text-emerald-800",
  Returned: "bg-violet-50 text-violet-800",
  Refunded: "bg-sky-50 text-sky-800",
};

const toneStyles: Record<string, string> = {
  rose: "from-[#f6dfe0] to-[#f0c8ce]",
  blue: "from-[#dce7f3] to-[#b9cce2]",
  peach: "from-[#f7e2d5] to-[#efc7ae]",
  lavender: "from-[#e7e2f3] to-[#cbc4e3]",
  mint: "from-[#dcebe3] to-[#bfd9ca]",
  sand: "from-[#ece5d7] to-[#d7c9ae]",
};

function formatDate(value: string | null) {
  if (!value) return "Not delivered yet";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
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

function ProductPlaceholder({ tone }: { tone: string }) {
  return (
    <div
      className={`relative grid h-[76px] w-[76px] shrink-0 place-items-center overflow-hidden rounded-2xl bg-gradient-to-br ${toneStyles[tone] ?? toneStyles.lavender}`}
      aria-label="Product image placeholder"
    >
      <div className="absolute h-12 w-12 rounded-[40%] border border-white/60 bg-white/25 shadow-[0_8px_18px_rgba(50,40,40,0.08)]" />
      <div className="absolute bottom-3 h-2 w-8 rounded-full bg-white/50 blur-sm" />
      <span className="relative text-[11px] font-semibold tracking-[0.18em] text-slate-600/65">
        ITEM
      </span>
    </div>
  );
}

export default function OrdersDashboard({
  customerName,
  orders,
}: {
  customerName: string;
  orders: DashboardOrder[];
}) {
  const [activeFilter, setActiveFilter] = useState<Filter>("All orders");
  const [query, setQuery] = useState("");

  const visibleOrders = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    return orders.filter((order) => {
      const matchesFilter =
        activeFilter === "All orders" || order.status === activeFilter;
      const matchesQuery =
        !normalized ||
        order.id.toLowerCase().includes(normalized) ||
        order.productName.toLowerCase().includes(normalized) ||
        order.category.toLowerCase().includes(normalized);
      return matchesFilter && matchesQuery;
    });
  }, [activeFilter, orders, query]);

  const counts = useMemo(
    () => ({
      total: orders.length,
      inProgress: orders.filter(
        (order) => order.status === "Ordered" || order.status === "Delayed",
      ).length,
      delivered: orders.filter((order) => order.status === "Delivered").length,
      support: orders.filter(
        (order) => order.status === "Delayed" || order.status === "Returned",
      ).length,
    }),
    [orders],
  );

  return (
    <main className="min-h-screen bg-[#f7f8f6] text-[#1e2825]">
      <header className="border-b border-[#e7ebe7] bg-white/85">
        <div className="mx-auto flex h-[76px] max-w-[1280px] items-center justify-between px-5 sm:px-8">
          <Link
            href="/"
            className="flex items-center gap-3"
            aria-label="Morrow home"
          >
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-[#253a32] text-white">
              <svg
                viewBox="0 0 24 24"
                className="h-5 w-5"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <path d="M19.5 4.5C12 4.5 6 7.8 6 13.2c0 3.1 2.3 5.3 5.3 5.3 5.2 0 8.2-6.4 8.2-14Z" />
                <path d="M4 20c2-4.4 5.5-7.4 10.5-9.2" />
              </svg>
            </span>
            <span className="font-[var(--font-geist-sans)] text-[17px] font-semibold tracking-[-0.04em]">
              Support IQ
            </span>
          </Link>
          <nav
            className="hidden items-center gap-8 text-[13px] font-medium text-[#7d8882] sm:flex"
            aria-label="Main navigation"
          >
            <span className="text-[#253a32]">My orders</span>
            <span>Help center</span>
          </nav>
          <div className="flex items-center gap-2 rounded-full border border-[#e6ebe7] bg-white py-1.5 pl-1.5 pr-3 text-sm font-medium text-[#34413a]">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-[#e8eee8] text-[11px] font-semibold">
              {customerName
                .split(" ")
                .map((part) => part[0])
                .join("")}
            </span>
            <span className="hidden sm:inline">{customerName}</span>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-[1280px] px-5 pb-8 pt-10 sm:px-8 sm:pt-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.055em] sm:text-[28px]">
              A little something, on its way.
            </h1>
          </div>
          <a
            href="mailto:support@morrow.example"
            className="inline-flex h-11 items-center justify-center gap-2 self-start rounded-full bg-[#253a32] px-5 text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#334c41] md:self-auto"
          >
            <svg
              viewBox="0 0 20 20"
              className="h-4 w-4"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M3.5 5.5A2 2 0 0 1 5.5 3.5h9a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2h-5l-4.5 3v-3.1a2 2 0 0 1-1.5-1.9v-6Z" />
              <path d="M6.5 7.5h7m-7 3h4" />
            </svg>
            Get help
          </a>
        </div>

        {/* <section
          className="mt-9 grid gap-3 sm:grid-cols-3"
          aria-label="Order summary"
        >
          <SummaryCard
            label="All orders"
            value={counts.total}
            detail="Since you joined us"
            icon="bag"
          />
          <SummaryCard
            label="On their way"
            value={counts.inProgress}
            detail="We’ll keep you posted"
            icon="route"
          />
          <SummaryCard
            label="Delivered"
            value={counts.delivered}
            detail={`${counts.support} orders may need a hand`}
            icon="check"
          />
        </section> */}

        <section className="mt-10" aria-labelledby="orders-title">
          <div className="flex flex-col gap-5 border-b border-[#e2e8e3] pb-5 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h2
                id="orders-title"
                className="text-[20px] font-semibold tracking-[-0.035em]"
              >
                Your orders{" "}
                <span className="ml-1 text-[13px] font-medium text-[#99a29c]">
                  {visibleOrders.length}
                </span>
              </h2>
              <p className="mt-1 text-[12px] text-[#89948d]">
                Track a delivery or find something you ordered.
              </p>
            </div>
            <label className="relative block w-full lg:max-w-[280px]">
              <svg
                viewBox="0 0 20 20"
                className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#97a19b]"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                aria-hidden="true"
              >
                <circle cx="8.8" cy="8.8" r="5.8" />
                <path d="m13.2 13.2 4 4" />
              </svg>
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search orders or products"
                className="h-11 w-full rounded-xl border border-[#e2e8e3] bg-white pl-10 pr-4 text-[13px] outline-none transition placeholder:text-[#a1aaa4] focus:border-[#91a499] focus:ring-4 focus:ring-[#789080]/10"
              />
            </label>
          </div>

          <div
            className="flex gap-2 overflow-x-auto py-4 [scrollbar-width:none]"
            role="group"
            aria-label="Filter orders by status"
          >
            {filters.map((filter) => (
              <button
                key={filter}
                onClick={() => setActiveFilter(filter)}
                aria-pressed={activeFilter === filter}
                className={`shrink-0 rounded-full px-4 py-2 text-[12px] font-medium transition ${activeFilter === filter ? "bg-[#253a32] text-white" : "bg-white text-[#6f7b73] ring-1 ring-inset ring-[#e4e9e5] hover:bg-[#f0f3f0]"}`}
              >
                {filter}
              </button>
            ))}
          </div>

          <div className="divide-y divide-[#edf0ed] overflow-hidden rounded-2xl border border-[#e5eae6] bg-white shadow-[0_5px_24px_rgba(28,49,37,0.035)]">
            {visibleOrders.length ? (
              visibleOrders.map((order) => (
                <Link
                  key={order.id}
                  href={`/orders/${encodeURIComponent(order.id)}`}
                  className="group block focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#789080]"
                >
                  <article className="flex flex-col gap-4 px-4 py-4 transition group-hover:bg-[#fcfdfb] sm:flex-row sm:items-center sm:px-5">
                  <ProductPlaceholder tone={order.imageTone} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-[14px] font-semibold tracking-[-0.02em] group-hover:text-[#546c5b]">
                        {order.productName}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${statusStyles[order.status]}`}
                      >
                        {order.status}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-[#89948d]">
                      {order.category}{" "}
                      <span className="px-1 text-[#c7cec9]">·</span>{" "}
                      {formatPrice(order.priceCents)}{" "}
                      <span className="px-1 text-[#c7cec9]">·</span> Qty{" "}
                      {order.quantity}
                    </p>
                    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#737f77]">
                      <svg
                        viewBox="0 0 16 16"
                        className="h-3.5 w-3.5 text-[#95a198]"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        aria-hidden="true"
                      >
                        <circle cx="8" cy="8" r="5.75" />
                        <path d="M8 4.5V8l2.2 1.5" />
                      </svg>
                      {order.trackingStatus}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 border-t border-[#f0f2f0] pt-3 sm:min-w-[170px] sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                    <div className="text-left sm:text-right">
                      <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-[#a0aaa3]">
                        Order {order.id}
                      </p>
                      <p className="mt-1 text-[12px] font-medium text-[#59665e]">
                        {formatDate(order.deliveredAt ?? order.orderedAt)}
                      </p>
                    </div>
                    <span className="text-[10px] font-medium text-[#a0aaa3]">
                      {order.deliveredAt ? "Delivered" : "In progress"}
                    </span>
                  </div>
                  </article>
                </Link>
              ))
            ) : (
              <div className="px-6 py-16 text-center">
                <p className="text-[14px] font-semibold">
                  No orders match that search.
                </p>
                <p className="mt-1 text-[12px] text-[#89948d]">
                  Try a different product name, order number, or status.
                </p>
                <button
                  onClick={() => {
                    setQuery("");
                    setActiveFilter("All orders");
                  }}
                  className="mt-4 text-[12px] font-semibold text-[#546c5b] underline underline-offset-4"
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
        </section>
        <footer className="mt-8 flex flex-col justify-between gap-2 text-[11px] text-[#a0aaa3] sm:flex-row">
          <span>Thoughtful things, thoughtfully delivered.</span>
          <span>Need a hand? We’re here for you.</span>
        </footer>
      </div>
    </main>
  );
}

function SummaryCard({
  label,
  value,
  detail,
  icon,
}: {
  label: string;
  value: number;
  detail: string;
  icon: "bag" | "route" | "check";
}) {
  const paths = {
    bag: (
      <>
        <path d="M5 7h10l1 10H4L5 7Z" />
        <path d="M7.5 7V5a2.5 2.5 0 0 1 5 0v2" />
      </>
    ),
    route: (
      <>
        <circle cx="5" cy="15" r="2" />
        <circle cx="15" cy="5" r="2" />
        <path d="M7 15c4 0 1-8 6-8" />
      </>
    ),
    check: (
      <>
        <circle cx="10" cy="10" r="7" />
        <path d="m6.5 10 2.3 2.3 4.8-5" />
      </>
    ),
  };

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-[#e5eae6] bg-white px-5 py-4 shadow-[0_4px_18px_rgba(28,49,37,0.025)]">
      <span className="grid h-10 w-10 place-items-center rounded-xl bg-[#f0f4f0] text-[#617a68]">
        <svg
          viewBox="0 0 20 20"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.35"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {paths[icon]}
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-[#849087]">{label}</p>
        <div className="mt-0.5 flex items-baseline gap-2">
          <span className="text-[22px] font-semibold leading-none tracking-[-0.05em]">
            {value}
          </span>
          <span className="truncate text-[10px] text-[#a2aaa4]">{detail}</span>
        </div>
      </div>
    </div>
  );
}
