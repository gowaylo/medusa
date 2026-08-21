import {
  ArrowLeft,
  ArrowPath,
  CheckCircle,
  Clock,
} from "@medusajs/icons"
import { Button, Container, Heading, Text, clx } from "@medusajs/ui"
import type { ReactNode } from "react"
import { Link, useParams } from "react-router-dom"

import {
  useUpdateWayloBackorderProduct,
  useWayloBackorderProduct,
  type WayloBackorderProduct,
  type WayloBackorderStatus,
  type WayloMoneyAmount,
} from "../../hooks/api"

export const WayloBackorderProductDetail = () => {
  const { id } = useParams()
  const { backorder_product: product, isPending } = useWayloBackorderProduct(
    id || "",
    {
      enabled: Boolean(id),
    }
  )

  return (
    <div className="min-h-screen bg-[#08090D] text-[#F0F2F8]">
      <div className="border-b border-[#FFFFFF1A] px-6 py-5">
        <Link
          to="/backorders"
          className="inline-flex min-h-11 items-center gap-2 rounded border border-[#FFFFFF1A] bg-[#0E0F16] px-3 py-2 text-small font-medium text-[#8892A4] hover:border-[#FFFFFF26] hover:text-[#F0F2F8]"
        >
          <ArrowLeft />
          Back Orders
        </Link>

        <div className="mt-5 flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <Text className="txt-compact-xsmall font-semibold uppercase text-[#8892A4]">
              Backorder Product
            </Text>
            <Heading level="h1" className="mt-2 text-[#F0F2F8]">
              {product?.product_name || "Loading campaign"}
            </Heading>
            <Text size="small" className="mt-2 font-mono text-[#8892A4]">
              {product?.sku || product?.product_id || id}
            </Text>
          </div>

          {product && <LifecycleActions product={product} />}
        </div>
      </div>

      <main className="space-y-5 px-6 py-6">
        <Container className="border-[#FFFFFF12] bg-[#0E0F16] p-0">
          <div className="flex items-center justify-between border-b border-[#FFFFFF12] px-5 py-4">
            <div>
              <Heading level="h2" className="text-[#F0F2F8]">
                Campaign Summary
              </Heading>
              <Text size="small" className="text-[#8892A4]">
                Lifecycle and open demand for this product
              </Text>
            </div>
            {product && <StatusBadge status={product.status} />}
          </div>

          {product ? (
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 xl:grid-cols-5">
              <SummaryMetric label="Units" value={product.backordered_quantity} />
              <SummaryMetric label="Customers" value={product.customers} />
              <SummaryMetric
                label="Revenue"
                value={formatMoney(product.revenue_at_risk)}
              />
              <SummaryMetric label="ETA" value={formatDate(product.eta)} />
              <SummaryMetric
                label="Recovery"
                value={
                  product.recovery_rate == null
                    ? "-"
                    : `${Math.round(product.recovery_rate * 100)}%`
                }
              />
            </div>
          ) : (
            <EmptyState label={isPending ? "Loading campaign" : "Campaign not found"} />
          )}
        </Container>

        {product && (
          <Container className="border-[#FFFFFF12] bg-[#0E0F16] p-0">
            <div className="border-b border-[#FFFFFF12] px-5 py-4">
              <Heading level="h2" className="text-[#F0F2F8]">
                Customer Demand
              </Heading>
              <Text size="small" className="text-[#8892A4]">
                Orders still waiting on this SKU
              </Text>
            </div>
            <DemandList product={product} />
          </Container>
        )}

        {product && (
          <Container className="border-[#FFFFFF12] bg-[#0E0F16] p-0">
            <div className="border-b border-[#FFFFFF12] px-5 py-4">
              <Heading level="h2" className="text-[#F0F2F8]">
                Lifecycle Events
              </Heading>
              <Text size="small" className="text-[#8892A4]">
                Sourcing, receiving, recovery, and closure activity
              </Text>
            </div>
            <EventList product={product} />
          </Container>
        )}
      </main>
    </div>
  )
}

const LifecycleActions = ({ product }: { product: WayloBackorderProduct }) => {
  const { mutateAsync, isPending } = useUpdateWayloBackorderProduct(product.id)

  return (
    <div className="flex flex-wrap gap-2">
      <LifecycleButton
        disabled={isPending}
        icon={<Clock />}
        label="Source"
        onClick={() => mutateAsync({ status: "sourced" })}
      />
      <LifecycleButton
        disabled={isPending}
        icon={<CheckCircle />}
        label="Received"
        onClick={() => mutateAsync({ status: "back_in_stock" })}
      />
      <LifecycleButton
        disabled={isPending}
        icon={<ArrowPath />}
        label="Close"
        onClick={() =>
          mutateAsync({
            status: "closed",
            closure_reason: "Other",
          })
        }
      />
    </div>
  )
}

const DemandList = ({ product }: { product: WayloBackorderProduct }) => {
  const orders = product.orders || []

  return (
    <div>
      <div className="space-y-3 p-4 lg:hidden">
        {orders.map((order) => (
          <article
            key={`${order.order_id}-${order.product_id}`}
            className="rounded-xl border border-[#FFFFFF12] bg-[#13141F] p-4"
          >
            <Text className="font-medium text-[#F0F2F8]">
              {order.customer || "Unknown customer"}
            </Text>
            <Text size="small" className="mt-1 font-mono text-[#8892A4]">
              Order #{order.display_id || order.order_id}
            </Text>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <SummaryMetric label="Units" value={order.quantity} compact />
              <SummaryMetric
                label="Revenue"
                value={formatMoney({
                  amount: order.quantity * order.unit_price,
                  currency_code: order.currency_code,
                })}
                compact
              />
            </div>
          </article>
        ))}
      </div>

      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[760px] text-left">
          <thead className="border-b border-[#FFFFFF12] text-[#8892A4]">
            <tr>
              <TableHeader>Order</TableHeader>
              <TableHeader>Customer</TableHeader>
              <TableHeader>Units</TableHeader>
              <TableHeader>Revenue</TableHeader>
              <TableHeader>Origin</TableHeader>
              <TableHeader>Requested</TableHeader>
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr
                key={`${order.order_id}-${order.product_id}`}
                className="border-b border-[#FFFFFF12]"
              >
                <td className="px-5 py-4">
                  <Link to={`/orders/${order.order_id}`}>
                    <Text className="font-medium text-[#F0F2F8]">
                      Order #{order.display_id || order.order_id}
                    </Text>
                  </Link>
                  <Text size="small" className="font-mono text-[#8892A4]">
                    {order.order_id}
                  </Text>
                </td>
                <td className="px-5 py-4 text-small text-[#F0F2F8]">
                  {order.customer || "Unknown customer"}
                </td>
                <td className="px-5 py-4 font-mono text-small text-[#F0F2F8]">
                  {order.quantity}
                </td>
                <td className="px-5 py-4 font-mono text-small text-[#F0F2F8]">
                  {formatMoney({
                    amount: order.quantity * order.unit_price,
                    currency_code: order.currency_code,
                  })}
                </td>
                <td className="px-5 py-4 text-small text-[#8892A4]">
                  {humanize(order.origin_channel || "legacy_unknown")}
                </td>
                <td className="px-5 py-4 font-mono text-small text-[#8892A4]">
                  {formatDate(order.requested_at)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {orders.length === 0 && <EmptyState label="No open customer demand" />}
    </div>
  )
}

const EventList = ({ product }: { product: WayloBackorderProduct }) => {
  const events = product.events || []

  return (
    <div className="divide-y divide-[#FFFFFF12]">
      {events.map((event) => (
        <div key={event.id} className="flex items-start gap-3 px-5 py-4">
          <span className="mt-1 h-2 w-2 rounded-full bg-[#5B8EFF]" />
          <div>
            <Text className="font-medium text-[#F0F2F8]">
              {humanize(event.event)}
            </Text>
            <Text size="small" className="mt-1 font-mono text-[#8892A4]">
              {formatDateTime(event.occurred_at)}
              {event.actor_id ? ` by ${event.actor_id}` : ""}
            </Text>
          </div>
        </div>
      ))}
      {events.length === 0 && <EmptyState label="No lifecycle events yet" />}
    </div>
  )
}

const SummaryMetric = ({
  label,
  value,
  compact,
}: {
  label: string
  value: ReactNode
  compact?: boolean
}) => (
  <div className="rounded-xl border border-[#FFFFFF12] bg-[#13141F] p-4">
    <Text className="txt-compact-xsmall font-semibold uppercase text-[#8892A4]">
      {label}
    </Text>
    <div
      className={clx(
        "mt-2 font-mono text-[#F0F2F8]",
        compact ? "text-small" : "text-xl"
      )}
    >
      {value}
    </div>
  </div>
)

const LifecycleButton = ({
  disabled,
  icon,
  label,
  onClick,
}: {
  disabled: boolean
  icon: ReactNode
  label: string
  onClick: () => void
}) => (
  <Button
    size="small"
    variant="secondary"
    disabled={disabled}
    onClick={onClick}
    className="border-[#FFFFFF1A] bg-[#13141F] text-[#F0F2F8] hover:bg-[#1A1C28]"
  >
    {icon}
    {label}
  </Button>
)

const StatusBadge = ({ status }: { status: WayloBackorderStatus }) => (
  <span className="inline-flex items-center gap-2 rounded border border-[#FFFFFF1A] bg-[#13141F] px-2 py-1 text-small text-[#F0F2F8]">
    <span
      className={clx(
        "h-2 w-2 rounded-full",
        status === "recovered" && "bg-[#2DD4BF]",
        ["closed", "cancelled"].includes(status) && "bg-[#FB923C]",
        status === "sourced" && "bg-[#A78BFA]",
        !["recovered", "closed", "cancelled", "sourced"].includes(status) &&
          "bg-[#5B8EFF]"
      )}
    />
    {humanize(status)}
  </span>
)

const TableHeader = ({ children }: { children: ReactNode }) => (
  <th className="px-5 py-3 text-xs font-semibold uppercase">
    {children}
  </th>
)

const EmptyState = ({ label }: { label: string }) => (
  <div className="border-t border-[#FFFFFF12] px-5 py-8 text-center text-small text-[#8892A4]">
    {label}
  </div>
)

function formatMoney(value: WayloMoneyAmount) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: value.currency_code.toUpperCase(),
  }).format(value.amount / 100)
}

function formatDate(value?: string | null) {
  if (!value) {
    return "-"
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
  }).format(new Date(value))
}

function formatDateTime(value?: string | null) {
  if (!value) {
    return "-"
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(value))
}

function humanize(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
}
