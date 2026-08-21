import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

import {
  backorderDatabase,
  listBackorderProductItems,
} from "../backorders/repository"

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const db = backorderDatabase(req.scope)
  const q = typeof req.query.q === "string" ? req.query.q : undefined
  const backorderProducts = await listBackorderProductItems(db, q)

  res.json({
    backorder_products: backorderProducts,
    count: backorderProducts.length,
    offset: 0,
    limit: backorderProducts.length,
  })
}
