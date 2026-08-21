import { randomUUID } from "crypto"
import type { Knex } from "knex"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"

import type {
  BackorderDemandRow,
  BackorderProductCampaignRow,
  BackorderStatus,
} from "./utils"
import { BACKORDER_ACTIVE_STATUSES, BACKORDER_STATUSES } from "./utils"

export type BackorderProductItem = {
  id: string
  product_id: string
  product_name: string
  sku: string | null
  status: BackorderStatus
  backordered_quantity: number
  requested_date: string | null
  sourced_date: string | null
  eta: string | null
  sourced_by: string | null
  recovery_rate: number | null
  customers: number
  revenue_at_risk: {
    amount: number
    currency_code: string
  }
  risk: "high" | "medium" | "low"
}

export type BackorderProductDetail = BackorderProductItem & {
  notes: string | null
  closure_kind: string | null
  closure_reason: string | null
  events: Array<{
    id: string
    event: string
    occurred_at: string
    actor_id: string | null
    data: Record<string, unknown>
  }>
  orders: BackorderDemandRow[]
}

export function backorderDatabase(scope: any) {
  return scope.resolve(ContainerRegistrationKeys.PG_CONNECTION) as Knex
}

export async function ensureBackorderTables(db: Knex) {
  await db.raw(`
    create table if not exists waylo_backorder_product (
      id text primary key,
      product_id text not null,
      status text not null default 'open',
      notes text,
      closure_kind text,
      closure_reason text,
      recovery_rate numeric,
      allocation_eligible boolean not null default true,
      sourced_at timestamptz,
      sourced_by text,
      eta_date date,
      received_at timestamptz,
      quantity_confirmed numeric,
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    )
  `)

  await db.raw(`
    create unique index if not exists waylo_backorder_product_one_active_per_product_idx
    on waylo_backorder_product (product_id)
    where status in ('open', 'sourced', 'back_in_stock', 'cart_ready', 'in_cart')
  `)

  await db.raw(`
    create table if not exists waylo_backorder_product_event (
      id text primary key,
      backorder_product_id text not null references waylo_backorder_product(id) on delete cascade,
      event text not null,
      actor_id text,
      data jsonb not null default '{}'::jsonb,
      occurred_at timestamptz not null default now()
    )
  `)
}

export async function listOpenBackorderDemand(
  db: Knex,
  query?: string
): Promise<BackorderDemandRow[]> {
  const result = await db.raw(
    `
      with demand as (
        select
          o.id as order_id,
          o.display_id as display_id,
          o.customer_id as customer_id,
          coalesce(
            nullif(c.company_name, ''),
            nullif(trim(concat_ws(' ', c.first_name, c.last_name)), ''),
            nullif(c.email, ''),
            nullif(o.email, ''),
            'Unknown customer'
          ) as customer,
          li.product_id as product_id,
          coalesce(nullif(li.product_title, ''), nullif(p.title, ''), li.title) as product,
          nullif(li.variant_sku, '') as sku,
          greatest(
            case
              when nullif(oi.metadata->>'backorder_quantity', '') is not null
                then nullif(oi.metadata->>'backorder_quantity', '')::numeric
              when nullif(li.metadata->>'backorder_quantity', '') is not null
                then nullif(li.metadata->>'backorder_quantity', '')::numeric
              when coalesce(
                oi.metadata->>'backordered',
                li.metadata->>'backordered',
                o.metadata->>'backordered',
                oi.metadata->>'is_backorder',
                li.metadata->>'is_backorder',
                o.metadata->>'is_backorder',
                pv.allow_backorder::text,
                'false'
              ) in ('true', '1', 'yes') then
                oi.quantity - oi.fulfilled_quantity - oi.shipped_quantity - oi.delivered_quantity - oi.written_off_quantity
              else 0
            end,
            0
          ) as quantity,
          coalesce(oi.unit_price, li.unit_price, 0) as unit_price,
          o.currency_code as currency_code,
          o.created_at as requested_at,
          coalesce(o.metadata->>'origin_channel', 'storefront_sync') as origin_channel
        from order_item oi
        join "order" o on o.id = oi.order_id
        join order_line_item li on li.id = oi.item_id
        left join product p on p.id = li.product_id
        left join product_variant pv on pv.id = li.variant_id
        left join customer c on c.id = o.customer_id
        where oi.deleted_at is null
          and li.deleted_at is null
          and o.deleted_at is null
          and o.is_draft_order = false
          and o.canceled_at is null
          and li.product_id is not null
      )
      select *
      from demand
      where quantity > 0
        and (
          ? = ''
          or customer ilike ?
          or product ilike ?
          or sku ilike ?
          or order_id ilike ?
          or display_id::text ilike ?
        )
      order by requested_at desc
    `,
    buildSearchBindings(query)
  )

  return result.rows.map(normalizeDemandRow)
}

export async function listCampaigns(
  db: Knex
): Promise<BackorderProductCampaignRow[]> {
  await ensureBackorderTables(db)

  const rows = await db("waylo_backorder_product")
    .select(
      "id",
      "product_id",
      "status",
      "eta_date",
      "sourced_at",
      "sourced_by",
      "recovery_rate"
    )
    .whereIn("status", [...BACKORDER_STATUSES])
    .orderBy("updated_at", "desc")

  return rows.map(normalizeCampaignRow)
}

export async function ensureOpenCampaignsForDemand(
  db: Knex,
  demand: BackorderDemandRow[]
) {
  await ensureBackorderTables(db)

  const productIds = Array.from(new Set(demand.map((row) => row.product_id)))

  for (const productId of productIds) {
    const active = await db("waylo_backorder_product")
      .select("id")
      .where({ product_id: productId })
      .whereIn("status", [...BACKORDER_ACTIVE_STATUSES])
      .first()

    if (!active) {
      await db("waylo_backorder_product").insert({
        id: nextBackorderProductId(),
        product_id: productId,
        status: "open",
      })
    }
  }
}

export async function listBackorderProductItems(db: Knex, query?: string) {
  const demand = await listOpenBackorderDemand(db, query)
  await ensureOpenCampaignsForDemand(db, demand)
  const campaigns = await listCampaigns(db)

  return campaigns
    .map((campaign) => buildBackorderProductItem(campaign, demand))
    .filter((item) => item.backordered_quantity > 0 || item.status !== "open")
}

export async function getBackorderProductDetail(db: Knex, id: string) {
  await ensureBackorderTables(db)

  const campaign = await db("waylo_backorder_product").where({ id }).first()

  if (!campaign) {
    return null
  }

  const demand = await listOpenBackorderDemand(db)
  const item = buildBackorderProductItem(normalizeCampaignRow(campaign), demand)
  const events = await db("waylo_backorder_product_event")
    .where({ backorder_product_id: id })
    .orderBy("occurred_at", "desc")

  return {
    ...item,
    notes: campaign.notes,
    closure_kind: campaign.closure_kind,
    closure_reason: campaign.closure_reason,
    events: events.map((event) => ({
      id: event.id,
      event: event.event,
      occurred_at: toIso(event.occurred_at),
      actor_id: event.actor_id,
      data: event.data || {},
    })),
    orders: demand.filter((row) => row.product_id === campaign.product_id),
  }
}

export async function transitionBackorderProduct(
  db: Knex,
  id: string,
  attrs: {
    status: BackorderStatus
    actor_id?: string | null
    notes?: string | null
    closure_reason?: string | null
    eta_date?: string | null
    quantity_confirmed?: number | null
  }
) {
  await ensureBackorderTables(db)

  const now = new Date()
  const patch: Record<string, unknown> = {
    status: attrs.status,
    updated_at: now,
  }

  if (attrs.notes !== undefined) {
    patch.notes = attrs.notes
  }

  if (attrs.closure_reason !== undefined) {
    patch.closure_reason = attrs.closure_reason
    patch.closure_kind = "manual_cancellation"
  }

  if (attrs.status === "sourced") {
    patch.sourced_at = now
    patch.sourced_by = attrs.actor_id || null
    patch.eta_date = attrs.eta_date || null
    patch.quantity_confirmed = attrs.quantity_confirmed || null
  }

  if (attrs.status === "back_in_stock") {
    patch.received_at = now
    patch.quantity_confirmed = attrs.quantity_confirmed || null
  }

  await db("waylo_backorder_product").where({ id }).update(patch)

  await db("waylo_backorder_product_event").insert({
    id: nextBackorderProductEventId(),
    backorder_product_id: id,
    event: eventForStatus(attrs.status),
    actor_id: attrs.actor_id || null,
    data: attrs,
    occurred_at: now,
  })

  return getBackorderProductDetail(db, id)
}

function buildBackorderProductItem(
  campaign: BackorderProductCampaignRow,
  demand: BackorderDemandRow[]
): BackorderProductItem {
  const productDemand = demand.filter((row) => row.product_id === campaign.product_id)
  const first = productDemand[0]
  const units = productDemand.reduce((total, row) => total + row.quantity, 0)
  const revenue = productDemand.reduce(
    (total, row) => total + row.quantity * row.unit_price,
    0
  )

  return {
    id: campaign.id,
    product_id: campaign.product_id,
    product_name: first?.product || campaign.product_id,
    sku: first?.sku || null,
    status: campaign.status,
    backordered_quantity: units,
    requested_date: first ? toIso(first.requested_at) : null,
    sourced_date: campaign.sourced_at,
    eta: campaign.eta_date,
    sourced_by: campaign.sourced_by,
    recovery_rate: campaign.recovery_rate,
    customers: new Set(productDemand.map((row) => row.customer_id).filter(Boolean)).size,
    revenue_at_risk: {
      amount: revenue,
      currency_code: first?.currency_code || "usd",
    },
    risk: revenue >= 100000 ? "high" : revenue >= 25000 ? "medium" : "low",
  }
}

function normalizeDemandRow(row: any): BackorderDemandRow {
  return {
    order_id: row.order_id,
    display_id: row.display_id == null ? null : Number(row.display_id),
    customer_id: row.customer_id,
    customer: row.customer,
    product_id: row.product_id,
    product: row.product,
    sku: row.sku,
    quantity: Number(row.quantity || 0),
    unit_price: Number(row.unit_price || 0),
    currency_code: row.currency_code || "usd",
    requested_at: toIso(row.requested_at),
    origin_channel: row.origin_channel,
  }
}

function normalizeCampaignRow(row: any): BackorderProductCampaignRow {
  return {
    id: row.id,
    product_id: row.product_id,
    status: row.status,
    eta_date: row.eta_date ? String(row.eta_date).slice(0, 10) : null,
    sourced_at: row.sourced_at ? toIso(row.sourced_at) : null,
    sourced_by: row.sourced_by,
    recovery_rate: row.recovery_rate == null ? null : Number(row.recovery_rate),
  }
}

function buildSearchBindings(query?: string) {
  const normalized = (query || "").trim()
  const pattern = `%${normalized}%`

  return [normalized, pattern, pattern, pattern, pattern, pattern]
}

function eventForStatus(status: BackorderStatus) {
  const events: Partial<Record<BackorderStatus, string>> = {
    sourced: "source",
    back_in_stock: "receive",
    cart_ready: "prepare_cart",
    in_cart: "move_to_cart",
    recovered: "recover",
    closed: "close",
    cancelled: "cancel",
  }

  return events[status] || "update"
}

function nextBackorderProductId() {
  return `bop_${randomUUID().replace(/-/g, "")}`
}

function nextBackorderProductEventId() {
  return `bope_${randomUUID().replace(/-/g, "")}`
}

function toIso(value: string | Date) {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}
