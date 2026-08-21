export const BACKORDER_ACTIVE_STATUSES = [
  "open",
  "sourced",
  "back_in_stock",
  "cart_ready",
  "in_cart",
] as const

export const BACKORDER_TERMINAL_STATUSES = [
  "recovered",
  "closed",
  "cancelled",
] as const

export const BACKORDER_STATUSES = [
  ...BACKORDER_ACTIVE_STATUSES,
  ...BACKORDER_TERMINAL_STATUSES,
] as const

export type BackorderStatus = (typeof BACKORDER_STATUSES)[number]

export type MoneyAmount = {
  amount: number
  currency_code: string
}

export type BackorderDemandRow = {
  order_id: string
  display_id: number | null
  customer_id: string | null
  customer: string | null
  product_id: string
  product: string
  sku: string | null
  quantity: number
  unit_price: number
  currency_code: string
  requested_at: string
  origin_channel: string | null
}

export type BackorderProductCampaignRow = {
  id: string
  product_id: string
  status: BackorderStatus
  eta_date: string | null
  sourced_at: string | null
  sourced_by: string | null
  recovery_rate: number | null
}

export type BackorderGroup = {
  lens: "order" | "customer" | "product"
  key: string
  title: string
  subtitle: string
  status: BackorderStatus | "backordered"
  origin_channel: string | null
  counts: {
    orders: number
    customers: number
    products: number
    units: number
    revenue_at_risk: MoneyAmount
  }
  navigation: {
    order_path?: string
    customer_path?: string
    campaign_path?: string
  }
  demands: BackorderDemandRow[]
}

export type BackorderDashboard = {
  summary: {
    open_order_count: number
    open_sku_count: number
    customer_count: number
    units_backordered: number
    revenue_at_risk: MoneyAmount
    active_campaign_count: number
  }
  lenses: {
    by_order: BackorderGroup[]
    by_customer: BackorderGroup[]
    by_product: BackorderGroup[]
  }
  kanban: Record<BackorderStatus | "backordered", BackorderGroup[]>
}

type DashboardInput = {
  campaigns: BackorderProductCampaignRow[]
  demand: BackorderDemandRow[]
}

export function buildBackorderDashboard({
  campaigns,
  demand,
}: DashboardInput): BackorderDashboard {
  const campaignByProductId = new Map(
    campaigns.map((campaign) => [campaign.product_id, campaign])
  )

  const summary = {
    open_order_count: countDistinct(demand, (row) => row.order_id),
    open_sku_count: countDistinct(demand, (row) => row.product_id),
    customer_count: countDistinct(demand, (row) => row.customer_id),
    units_backordered: sum(demand, (row) => row.quantity),
    revenue_at_risk: moneySum(demand),
    active_campaign_count: campaigns.filter((campaign) =>
      isActiveCampaignStatus(campaign.status)
    ).length,
  }

  const byOrder = groupDemand(demand, (row) => row.order_id).map((rows) => {
    const first = rows[0]

    return buildGroup({
      lens: "order",
      key: first.order_id,
      title: first.customer || `Order #${first.display_id || first.order_id}`,
      subtitle: `Order #${first.display_id || first.order_id}`,
      status: "backordered",
      originChannel: first.origin_channel,
      navigation: {
        order_path: `/orders/${first.order_id}`,
      },
      rows,
    })
  })

  const byCustomer = groupDemand(demand, (row) => row.customer_id || "unknown")
    .map((rows) => {
      const first = rows[0]
      const customerKey = first.customer_id || "unknown"

      return buildGroup({
        lens: "customer",
        key: customerKey,
        title: first.customer || "Unknown customer",
        subtitle: `${countDistinct(rows, (row) => row.order_id)} open orders`,
        status: "backordered",
        originChannel: first.origin_channel,
        navigation: first.customer_id
          ? {
              customer_path: `/customers/${first.customer_id}`,
            }
          : {},
        rows,
      })
    })
    .sort(byUnitsThenTitle)

  const byProduct = groupDemand(demand, (row) => row.product_id)
    .map((rows) => {
      const first = rows[0]
      const campaign = campaignByProductId.get(first.product_id)

      return buildGroup({
        lens: "product",
        key: first.product_id,
        title: first.product,
        subtitle: first.sku || "No SKU",
        status: campaign?.status || "backordered",
        originChannel: first.origin_channel,
        navigation: campaign
          ? {
              campaign_path: `/backorder-products/${campaign.id}`,
            }
          : {},
        rows,
      })
    })
    .sort(byUnitsThenTitle)

  return {
    summary,
    lenses: {
      by_order: byOrder,
      by_customer: byCustomer,
      by_product: byProduct,
    },
    kanban: buildKanban(byProduct),
  }
}

function buildGroup({
  lens,
  key,
  title,
  subtitle,
  status,
  originChannel,
  navigation,
  rows,
}: {
  lens: BackorderGroup["lens"]
  key: string
  title: string
  subtitle: string
  status: BackorderGroup["status"]
  originChannel: string | null
  navigation: BackorderGroup["navigation"]
  rows: BackorderDemandRow[]
}): BackorderGroup {
  return {
    lens,
    key,
    title,
    subtitle,
    status,
    origin_channel: originChannel,
    counts: {
      orders: countDistinct(rows, (row) => row.order_id),
      customers: countDistinct(rows, (row) => row.customer_id),
      products: countDistinct(rows, (row) => row.product_id),
      units: sum(rows, (row) => row.quantity),
      revenue_at_risk: moneySum(rows),
    },
    navigation,
    demands: rows,
  }
}

function buildKanban(groups: BackorderGroup[]) {
  const initial: Record<BackorderStatus | "backordered", BackorderGroup[]> = {
    backordered: [],
    open: [],
    sourced: [],
    back_in_stock: [],
    cart_ready: [],
    in_cart: [],
    recovered: [],
    closed: [],
    cancelled: [],
  }

  return groups.reduce((kanban, group) => {
    kanban[group.status].push(group)
    return kanban
  }, initial)
}

function groupDemand(
  demand: BackorderDemandRow[],
  key: (row: BackorderDemandRow) => string
) {
  const groups = new Map<string, BackorderDemandRow[]>()

  demand.forEach((row) => {
    const groupKey = key(row)
    const rows = groups.get(groupKey) || []
    rows.push(row)
    groups.set(groupKey, rows)
  })

  return Array.from(groups.values())
}

function moneySum(rows: BackorderDemandRow[]): MoneyAmount {
  const currencyCode = rows[0]?.currency_code || "usd"

  return {
    amount: sum(rows, (row) => row.quantity * row.unit_price),
    currency_code: currencyCode,
  }
}

function countDistinct<T>(
  rows: T[],
  getValue: (row: T) => string | number | null | undefined
) {
  return new Set(rows.map(getValue).filter((value) => value != null)).size
}

function sum<T>(rows: T[], getValue: (row: T) => number) {
  return rows.reduce((total, row) => total + getValue(row), 0)
}

function byUnitsThenTitle(first: BackorderGroup, second: BackorderGroup) {
  return (
    second.counts.units - first.counts.units ||
    first.title.localeCompare(second.title)
  )
}

function isActiveCampaignStatus(status: BackorderStatus) {
  return BACKORDER_ACTIVE_STATUSES.some((activeStatus) => activeStatus === status)
}
