import {
  ArrowPath,
  CheckCircle,
  Clock,
  ListBullet,
  MagnifyingGlass,
  QueueList,
} from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Text, clx } from "@medusajs/ui"
import { useMemo, useState } from "react"
import type { ReactNode } from "react"
import { Link } from "react-router-dom"

import {
  useUpdateWayloBackorderProduct,
  useWayloBackorderProducts,
  useWayloBackorders,
  type WayloBackorderDashboard,
  type WayloBackorderGroup,
  type WayloBackorderProduct,
  type WayloBackorderStatus,
  type WayloMoneyAmount,
} from "../../hooks/api"

type LensKey = "by_order" | "by_customer" | "by_product"
type ViewMode = "table" | "kanban"

const lenses: Array<{ key: LensKey; label: string }> = [
  { key: "by_order", label: "By Order" },
  { key: "by_customer", label: "By Customer" },
  { key: "by_product", label: "By Product" },
]

const kanbanColumns: Array<{ key: WayloBackorderStatus; label: string }> = [
  { key: "backordered", label: "Backordered" },
  { key: "open", label: "Open" },
  { key: "sourced", label: "Sourced" },
  { key: "back_in_stock", label: "Back in stock" },
  { key: "cart_ready", label: "Cart ready" },
  { key: "in_cart", label: "In cart" },
  { key: "recovered", label: "Recovered" },
  { key: "closed", label: "Closed" },
]

export const WayloBackorders = () => {
  const [q, setQ] = useState("")
  const [lens, setLens] = useState<LensKey>("by_order")
  const [view, setView] = useState<ViewMode>("table")

  const query = useMemo(() => ({ q: q || undefined }), [q])
  const { backorders, isPending: isDashboardPending } =
    useWayloBackorders(query)
  const { backorder_products, isPending: isProductsPending } =
    useWayloBackorderProducts(query)

  const groups = backorders?.lenses[lens] || []
  const products = backorder_products || []

  return (
    <div className="min-h-screen bg-[#08090D] text-[#F0F2F8]">
      <div className="border-b border-[#FFFFFF1A] px-6 py-5">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <Text className="txt-compact-xsmall font-semibold uppercase text-[#8892A4]">
              Orders module
            </Text>
            <Heading level="h1" className="mt-2 text-[#F0F2F8]">
              Back Orders
            </Heading>
          </div>

          <div className="flex flex-wrap gap-2">
            <ModeButton
              active={view === "table"}
              icon={<ListBullet />}
              label="Table"
              onClick={() => setView("table")}
            />
            <ModeButton
              active={view === "kanban"}
              icon={<QueueList />}
              label="Kanban"
              onClick={() => setView("kanban")}
            />
          </div>
        </div>

        <div className="mt-5 max-w-xl">
          <div className="relative">
            <MagnifyingGlass className="absolute left-3 top-2.5 text-[#5C6478]" />
            <Input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              placeholder="Search customer, product, SKU, or order"
              className="min-h-11 border-[#FFFFFF1A] bg-[#0E0F16] pl-9 text-[#F0F2F8] placeholder:text-[#5C6478]"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-wrap gap-2">
          {lenses.map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setLens(item.key)}
              className={clx(
                "min-h-11 rounded px-3 py-2 text-small font-medium transition-colors",
                lens === item.key
                  ? "border border-[#5B8EFF] bg-[#5B8EFF1A] text-[#5B8EFF]"
                  : "border border-[#FFFFFF1A] bg-[#0E0F16] text-[#8892A4] hover:border-[#FFFFFF26] hover:text-[#F0F2F8]"
              )}
            >
              {item.label}
              <span className="ml-2 tabular-nums">
                {backorders?.lenses[item.key].length || 0}
              </span>
            </button>
          ))}
        </div>
      </div>

      <main className="space-y-5 px-6 py-6">
        <SummaryCards summary={backorders?.summary} loading={isDashboardPending} />

        <Container className="border-[#FFFFFF12] bg-[#0E0F16] p-0">
          <div className="flex items-center justify-between border-b border-[#FFFFFF12] px-5 py-4">
            <div>
              <Heading level="h2" className="text-[#F0F2F8]">
                Demand workspace
              </Heading>
              <Text size="small" className="text-[#8892A4]">
                {lenses.find((item) => item.key === lens)?.label}
              </Text>
            </div>
            <Badge className="border-[#5B8EFF4D] bg-[#5B8EFF1A] text-[#5B8EFF]">
              {groups.length} groups
            </Badge>
          </div>

          {view === "table" ? (
            <BackorderTable groups={groups} />
          ) : (
            <BackorderKanban groupsByStatus={backorders?.kanban} />
          )}
        </Container>

        <Container className="border-[#FFFFFF12] bg-[#0E0F16] p-0">
          <div className="flex items-center justify-between border-b border-[#FFFFFF12] px-5 py-4">
            <div>
              <Heading level="h2" className="text-[#F0F2F8]">
                Product Campaigns
              </Heading>
              <Text size="small" className="text-[#8892A4]">
                Backorder Products
              </Text>
            </div>
            <Badge className="border-[#FFFFFF1A] bg-[#13141F] text-[#8892A4]">
              {products.length} campaigns
            </Badge>
          </div>
          <BackorderProductsTable
            products={products}
            loading={isProductsPending}
          />
        </Container>
      </main>
    </div>
  )
}

const SummaryCards = ({
  summary,
  loading,
}: {
  summary?: WayloBackorderDashboard["summary"]
  loading: boolean
}) => {
  const cards = [
    {
      label: "Open backorders",
      value: summary?.open_order_count,
      hint: `${summary?.open_sku_count || 0} products`,
    },
    {
      label: "Customers",
      value: summary?.customer_count,
      hint: "affected accounts",
    },
    {
      label: "Units",
      value: summary?.units_backordered,
      hint: "open demand",
    },
    {
      label: "Revenue at risk",
      value: summary?.revenue_at_risk
        ? formatMoney(summary.revenue_at_risk)
        : undefined,
      hint: `${summary?.active_campaign_count || 0} campaigns`,
    },
  ]

  return (
    <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => (
        <article
          key={card.label}
          className="rounded-xl border border-[#FFFFFF1A] bg-[#0E0F16] p-4"
        >
          <Text className="txt-compact-xsmall font-semibold uppercase text-[#8892A4]">
            {card.label}
          </Text>
          <strong className="mt-2 block text-2xl text-[#F0F2F8]">
            {loading ? "..." : card.value ?? 0}
          </strong>
          <Text size="small" className="mt-1 text-[#8892A4]">
            {card.hint}
          </Text>
        </article>
      ))}
    </section>
  )
}

const BackorderTable = ({ groups }: { groups: WayloBackorderGroup[] }) => {
  return (
    <div>
      <div className="space-y-3 p-4 lg:hidden">
        {groups.map((group) => (
          <BackorderGroupCard key={`${group.lens}-${group.key}`} group={group} />
        ))}
      </div>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[760px] text-left">
        <thead className="border-b border-[#FFFFFF12] text-[#8892A4]">
          <tr>
            <TableHeader>Group</TableHeader>
            <TableHeader>Status</TableHeader>
            <TableHeader>Orders</TableHeader>
            <TableHeader>Customers</TableHeader>
            <TableHeader>Units</TableHeader>
            <TableHeader>Revenue</TableHeader>
            <TableHeader>Origin</TableHeader>
          </tr>
        </thead>
        <tbody>
          {groups.map((group) => (
            <tr key={`${group.lens}-${group.key}`} className="border-b border-[#FFFFFF12]">
              <td className="px-5 py-4">
                <Text className="font-medium text-[#F0F2F8]">{group.title}</Text>
                <Text size="small" className="font-mono text-[#8892A4]">
                  {group.subtitle}
                </Text>
              </td>
              <td className="px-5 py-4">
                <StatusBadge status={group.status} />
              </td>
              <MetricCell value={group.counts.orders} />
              <MetricCell value={group.counts.customers} />
              <MetricCell value={group.counts.units} />
              <td className="px-5 py-4 font-mono text-small text-[#F0F2F8]">
                {formatMoney(group.counts.revenue_at_risk)}
              </td>
              <td className="px-5 py-4 text-small text-[#8892A4]">
                {humanize(group.origin_channel || "legacy_unknown")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
      {groups.length === 0 && <EmptyState label="No backorders found" />}
    </div>
  )
}

const BackorderGroupCard = ({ group }: { group: WayloBackorderGroup }) => (
  <article className="rounded-xl border border-[#FFFFFF12] bg-[#13141F] p-4">
    <div className="flex items-start justify-between gap-3">
      <div>
        <Text className="font-medium text-[#F0F2F8]">{group.title}</Text>
        <Text size="small" className="mt-1 font-mono text-[#8892A4]">
          {group.subtitle}
        </Text>
      </div>
      <StatusBadge status={group.status} />
    </div>
    <div className="mt-4 grid grid-cols-2 gap-3 text-small">
      <MobileMetric label="Orders" value={group.counts.orders} />
      <MobileMetric label="Customers" value={group.counts.customers} />
      <MobileMetric label="Units" value={group.counts.units} />
      <MobileMetric label="Revenue" value={formatMoney(group.counts.revenue_at_risk)} />
    </div>
  </article>
)

const BackorderKanban = ({
  groupsByStatus,
}: {
  groupsByStatus?: Record<WayloBackorderStatus, WayloBackorderGroup[]>
}) => {
  return (
    <div className="grid min-h-[360px] grid-cols-1 gap-3 overflow-x-auto p-4 lg:grid-cols-4 xl:grid-cols-8">
      {kanbanColumns.map((column) => {
        const groups = groupsByStatus?.[column.key] || []

        return (
          <section
            key={column.key}
            className="min-w-[220px] rounded-xl border border-[#FFFFFF12] bg-[#13141F] p-3"
          >
            <div className="flex items-center justify-between">
              <Text className="font-medium text-[#F0F2F8]">{column.label}</Text>
              <span className="font-mono text-small text-[#8892A4]">
                {groups.length}
              </span>
            </div>
            <div className="mt-3 space-y-2">
              {groups.map((group) => (
                <article
                  key={`${column.key}-${group.key}`}
                  className="rounded border border-[#FFFFFF12] bg-[#0E0F16] p-3"
                >
                  <Text size="small" className="font-medium text-[#F0F2F8]">
                    {group.title}
                  </Text>
                  <Text size="xsmall" className="mt-1 font-mono text-[#8892A4]">
                    {group.subtitle}
                  </Text>
                  <div className="mt-3 flex items-center justify-between text-small text-[#8892A4]">
                    <span>{group.counts.units} units</span>
                    <span>{formatMoney(group.counts.revenue_at_risk)}</span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )
      })}
    </div>
  )
}

const BackorderProductsTable = ({
  products,
  loading,
}: {
  products: WayloBackorderProduct[]
  loading: boolean
}) => {
  return (
    <div>
      <div className="space-y-3 p-4 lg:hidden">
        {products.map((product) => (
          <BackorderProductCard key={product.id} product={product} />
        ))}
      </div>
      <div className="hidden overflow-x-auto lg:block">
        <table className="w-full min-w-[900px] text-left">
        <thead className="border-b border-[#FFFFFF12] text-[#8892A4]">
          <tr>
            <TableHeader>Product</TableHeader>
            <TableHeader>Status</TableHeader>
            <TableHeader>Risk</TableHeader>
            <TableHeader>Units</TableHeader>
            <TableHeader>Customers</TableHeader>
            <TableHeader>Revenue</TableHeader>
            <TableHeader>ETA</TableHeader>
            <TableHeader>Actions</TableHeader>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <BackorderProductRow key={product.id} product={product} />
          ))}
        </tbody>
      </table>
      </div>
      {products.length === 0 && (
        <EmptyState label={loading ? "Loading campaigns" : "No campaigns found"} />
      )}
    </div>
  )
}

const BackorderProductCard = ({
  product,
}: {
  product: WayloBackorderProduct
}) => {
  const { mutateAsync, isPending } = useUpdateWayloBackorderProduct(product.id)

  return (
    <article className="rounded-xl border border-[#FFFFFF12] bg-[#13141F] p-4">
      <div className="flex items-start justify-between gap-3">
        <Link to={`/backorder-products/${product.id}`}>
          <Text className="font-medium text-[#F0F2F8]">{product.product_name}</Text>
          <Text size="small" className="mt-1 font-mono text-[#8892A4]">
            {product.sku || product.product_id}
          </Text>
        </Link>
        <StatusBadge status={product.status} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-small">
        <MobileMetric label="Units" value={product.backordered_quantity} />
        <MobileMetric label="Customers" value={product.customers} />
        <MobileMetric label="Revenue" value={formatMoney(product.revenue_at_risk)} />
        <MobileMetric label="ETA" value={formatDate(product.eta)} />
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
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
    </article>
  )
}

const BackorderProductRow = ({
  product,
}: {
  product: WayloBackorderProduct
}) => {
  const { mutateAsync, isPending } = useUpdateWayloBackorderProduct(product.id)

  return (
    <tr className="border-b border-[#FFFFFF12]">
      <td className="px-5 py-4">
        <Link to={`/backorder-products/${product.id}`}>
          <Text className="font-medium text-[#F0F2F8]">{product.product_name}</Text>
        </Link>
        <Text size="small" className="font-mono text-[#8892A4]">
          {product.sku || product.product_id}
        </Text>
      </td>
      <td className="px-5 py-4">
        <StatusBadge status={product.status} />
      </td>
      <td className="px-5 py-4">
        <RiskBadge risk={product.risk} />
      </td>
      <MetricCell value={product.backordered_quantity} />
      <MetricCell value={product.customers} />
      <td className="px-5 py-4 font-mono text-small text-[#F0F2F8]">
        {formatMoney(product.revenue_at_risk)}
      </td>
      <td className="px-5 py-4 text-small text-[#8892A4]">
        {formatDate(product.eta)}
      </td>
      <td className="px-5 py-4">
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
      </td>
    </tr>
  )
}

const ModeButton = ({
  active,
  icon,
  label,
  onClick,
}: {
  active: boolean
  icon: ReactNode
  label: string
  onClick: () => void
}) => (
  <button
    type="button"
    onClick={onClick}
    className={clx(
      "flex min-h-11 items-center gap-2 rounded border px-3 py-2 text-small font-medium transition-colors",
      active
        ? "border-[#5B8EFF] bg-[#5B8EFF1A] text-[#5B8EFF]"
        : "border-[#FFFFFF1A] bg-[#0E0F16] text-[#8892A4] hover:border-[#FFFFFF26] hover:text-[#F0F2F8]"
    )}
  >
    {icon}
    {label}
  </button>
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

const RiskBadge = ({ risk }: { risk: WayloBackorderProduct["risk"] }) => (
  <Badge
    className={clx(
      risk === "high" && "border-[#FB923C4D] bg-[#FB923C1A] text-[#FB923C]",
      risk === "medium" && "border-[#A78BFA4D] bg-[#A78BFA1A] text-[#A78BFA]",
      risk === "low" && "border-[#FFFFFF1A] bg-[#13141F] text-[#8892A4]"
    )}
  >
    {humanize(risk)}
  </Badge>
)

const TableHeader = ({ children }: { children: ReactNode }) => (
  <th className="px-5 py-3 text-xs font-semibold uppercase">
    {children}
  </th>
)

const MetricCell = ({ value }: { value: number }) => (
  <td className="px-5 py-4 font-mono text-small text-[#F0F2F8]">{value}</td>
)

const MobileMetric = ({
  label,
  value,
}: {
  label: string
  value: ReactNode
}) => (
  <div className="rounded border border-[#FFFFFF12] bg-[#0E0F16] p-3">
    <Text size="xsmall" className="font-semibold uppercase text-[#8892A4]">
      {label}
    </Text>
    <div className="mt-1 font-mono text-small text-[#F0F2F8]">{value}</div>
  </div>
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

function humanize(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ")
}
