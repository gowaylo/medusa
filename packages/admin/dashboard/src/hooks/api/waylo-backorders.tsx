import { FetchError } from "@medusajs/js-sdk"
import {
  useMutation,
  UseMutationOptions,
  useQuery,
  UseQueryOptions,
} from "@tanstack/react-query"

import { sdk } from "../../lib/client"
import { queryClient } from "../../lib/query-client"
import { queryKeysFactory } from "../../lib/query-key-factory"

export type WayloMoneyAmount = {
  amount: number
  currency_code: string
}

export type WayloBackorderStatus =
  | "backordered"
  | "open"
  | "sourced"
  | "back_in_stock"
  | "cart_ready"
  | "in_cart"
  | "recovered"
  | "closed"
  | "cancelled"

export type WayloBackorderDemand = {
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

export type WayloBackorderGroup = {
  lens: "order" | "customer" | "product"
  key: string
  title: string
  subtitle: string
  status: WayloBackorderStatus
  origin_channel: string | null
  counts: {
    orders: number
    customers: number
    products: number
    units: number
    revenue_at_risk: WayloMoneyAmount
  }
  navigation: {
    order_path?: string
    customer_path?: string
    campaign_path?: string
  }
  demands: WayloBackorderDemand[]
}

export type WayloBackorderDashboard = {
  summary: {
    open_order_count: number
    open_sku_count: number
    customer_count: number
    units_backordered: number
    revenue_at_risk: WayloMoneyAmount
    active_campaign_count: number
  }
  lenses: {
    by_order: WayloBackorderGroup[]
    by_customer: WayloBackorderGroup[]
    by_product: WayloBackorderGroup[]
  }
  kanban: Record<WayloBackorderStatus, WayloBackorderGroup[]>
}

export type WayloBackorderProduct = {
  id: string
  product_id: string
  product_name: string
  sku: string | null
  status: Exclude<WayloBackorderStatus, "backordered">
  backordered_quantity: number
  requested_date: string | null
  sourced_date: string | null
  eta: string | null
  sourced_by: string | null
  recovery_rate: number | null
  customers: number
  revenue_at_risk: WayloMoneyAmount
  risk: "high" | "medium" | "low"
  notes?: string | null
  closure_kind?: string | null
  closure_reason?: string | null
  events?: Array<{
    id: string
    event: string
    occurred_at: string
    actor_id: string | null
    data: Record<string, unknown>
  }>
  orders?: WayloBackorderDemand[]
}

type DashboardResponse = {
  backorders: WayloBackorderDashboard
}

type ProductListResponse = {
  backorder_products: WayloBackorderProduct[]
  count: number
  offset: number
  limit: number
}

type ProductResponse = {
  backorder_product: WayloBackorderProduct
}

export const wayloBackorderQueryKeys =
  queryKeysFactory("waylo_backorders" as const)
export const wayloBackorderProductQueryKeys = queryKeysFactory(
  "waylo_backorder_products" as const
)

export const useWayloBackorders = (
  query?: { q?: string },
  options?: Omit<
    UseQueryOptions<DashboardResponse, FetchError, DashboardResponse>,
    "queryFn" | "queryKey"
  >
) => {
  const { data, ...rest } = useQuery({
    queryKey: wayloBackorderQueryKeys.list(query),
    queryFn: async () =>
      sdk.client.fetch<DashboardResponse>("/admin/backorders", {
        query,
      }),
    ...options,
  })

  return { ...data, ...rest }
}

export const useWayloBackorderProducts = (
  query?: { q?: string },
  options?: Omit<
    UseQueryOptions<ProductListResponse, FetchError, ProductListResponse>,
    "queryFn" | "queryKey"
  >
) => {
  const { data, ...rest } = useQuery({
    queryKey: wayloBackorderProductQueryKeys.list(query),
    queryFn: async () =>
      sdk.client.fetch<ProductListResponse>("/admin/backorder-products", {
        query,
      }),
    ...options,
  })

  return { ...data, ...rest }
}

export const useWayloBackorderProduct = (
  id: string,
  options?: Omit<
    UseQueryOptions<ProductResponse, FetchError, ProductResponse>,
    "queryFn" | "queryKey"
  >
) => {
  const { data, ...rest } = useQuery({
    queryKey: wayloBackorderProductQueryKeys.detail(id),
    queryFn: async () =>
      sdk.client.fetch<ProductResponse>(`/admin/backorder-products/${id}`),
    ...options,
  })

  return { ...data, ...rest }
}

export const useUpdateWayloBackorderProduct = (
  id: string,
  options?: UseMutationOptions<
    ProductResponse,
    FetchError,
    Partial<WayloBackorderProduct>
  >
) => {
  return useMutation({
    mutationFn: (payload) =>
      sdk.client.fetch<ProductResponse>(`/admin/backorder-products/${id}`, {
        method: "PATCH",
        body: payload,
      }),
    onSuccess: (data, variables, context) => {
      queryClient.invalidateQueries({
        queryKey: wayloBackorderQueryKeys.all,
      })
      queryClient.invalidateQueries({
        queryKey: wayloBackorderProductQueryKeys.all,
      })
      options?.onSuccess?.(data, variables, context)
    },
    ...options,
  })
}
