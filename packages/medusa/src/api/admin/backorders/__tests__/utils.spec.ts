import {
  buildBackorderDashboard,
  type BackorderDemandRow,
  type BackorderProductCampaignRow,
} from "../utils"

describe("Waylo backorder dashboard", () => {
  it("groups open demand by order, customer, and product with Waylo summary metrics", () => {
    const campaigns: BackorderProductCampaignRow[] = [
      {
        id: "bop_1",
        product_id: "prod_1",
        status: "sourced",
        eta_date: "2026-09-02",
        sourced_at: "2026-08-20T10:00:00.000Z",
        sourced_by: "Ops",
        recovery_rate: null,
      },
    ]

    const demand: BackorderDemandRow[] = [
      {
        order_id: "ord_1",
        display_id: 1001,
        customer_id: "cus_1",
        customer: "Acme Market",
        product_id: "prod_1",
        product: "Sparkling Water",
        sku: "SPARK-12",
        quantity: 3,
        unit_price: 1200,
        currency_code: "usd",
        requested_at: "2026-08-18T12:00:00.000Z",
        origin_channel: "admin_chat",
      },
      {
        order_id: "ord_2",
        display_id: 1002,
        customer_id: "cus_2",
        customer: "North Cafe",
        product_id: "prod_1",
        product: "Sparkling Water",
        sku: "SPARK-12",
        quantity: 2,
        unit_price: 1200,
        currency_code: "usd",
        requested_at: "2026-08-19T12:00:00.000Z",
        origin_channel: "storefront_sync",
      },
    ]

    const dashboard = buildBackorderDashboard({ campaigns, demand })

    expect(dashboard.summary).toEqual({
      open_order_count: 2,
      open_sku_count: 1,
      customer_count: 2,
      units_backordered: 5,
      revenue_at_risk: {
        amount: 6000,
        currency_code: "usd",
      },
      active_campaign_count: 1,
    })

    expect(dashboard.lenses.by_order).toHaveLength(2)
    expect(dashboard.lenses.by_customer).toHaveLength(2)
    expect(dashboard.lenses.by_product).toEqual([
      expect.objectContaining({
        key: "prod_1",
        title: "Sparkling Water",
        subtitle: "SPARK-12",
        counts: expect.objectContaining({
          orders: 2,
          customers: 2,
          units: 5,
          revenue_at_risk: {
            amount: 6000,
            currency_code: "usd",
          },
        }),
        navigation: {
          campaign_path: "/backorder-products/bop_1",
        },
        status: "sourced",
      }),
    ])
    expect(dashboard.kanban.sourced).toHaveLength(1)
  })

  it("keeps unsourced product demand in the backordered lane and excludes terminal campaigns from the active count", () => {
    const campaigns: BackorderProductCampaignRow[] = [
      {
        id: "bop_closed",
        product_id: "prod_closed",
        status: "closed",
        eta_date: null,
        sourced_at: null,
        sourced_by: null,
        recovery_rate: null,
      },
    ]

    const demand: BackorderDemandRow[] = [
      {
        order_id: "ord_1",
        display_id: 1001,
        customer_id: "cus_1",
        customer: "Acme Market",
        product_id: "prod_open",
        product: "Still Water",
        sku: "STILL-12",
        quantity: 4,
        unit_price: 900,
        currency_code: "usd",
        requested_at: "2026-08-18T12:00:00.000Z",
        origin_channel: "admin_chat",
      },
      {
        order_id: "ord_2",
        display_id: 1002,
        customer_id: "cus_2",
        customer: "North Cafe",
        product_id: "prod_closed",
        product: "Closed Product",
        sku: "CLOSED-12",
        quantity: 1,
        unit_price: 1200,
        currency_code: "usd",
        requested_at: "2026-08-19T12:00:00.000Z",
        origin_channel: "storefront_sync",
      },
    ]

    const dashboard = buildBackorderDashboard({ campaigns, demand })

    expect(dashboard.summary.active_campaign_count).toBe(0)
    expect(dashboard.kanban.backordered).toEqual([
      expect.objectContaining({
        key: "prod_open",
        status: "backordered",
      }),
    ])
    expect(dashboard.kanban.closed).toEqual([
      expect.objectContaining({
        key: "prod_closed",
        status: "closed",
      }),
    ])
  })
})
