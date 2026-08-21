import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import { MedusaError } from "@medusajs/framework/utils"

import {
  backorderDatabase,
  getBackorderProductDetail,
  transitionBackorderProduct,
} from "../../backorders/repository"
import { BACKORDER_STATUSES, type BackorderStatus } from "../../backorders/utils"

type UpdateBackorderProductBody = {
  status?: BackorderStatus
  notes?: string | null
  closure_reason?: string | null
  eta_date?: string | null
  quantity_confirmed?: number | null
}

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const db = backorderDatabase(req.scope)
  const backorderProduct = await getBackorderProductDetail(db, req.params.id)

  if (!backorderProduct) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Backorder product ${req.params.id} was not found`
    )
  }

  res.json({
    backorder_product: backorderProduct,
  })
}

export const PATCH = async (
  req: AuthenticatedMedusaRequest<UpdateBackorderProductBody>,
  res: MedusaResponse
) => {
  const status = req.body.status

  if (!status || !BACKORDER_STATUSES.includes(status)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      "A valid backorder product status is required"
    )
  }

  const db = backorderDatabase(req.scope)
  const actorId = req.auth_context?.actor_id || null
  const backorderProduct = await transitionBackorderProduct(db, req.params.id, {
    status,
    actor_id: actorId,
    notes: req.body.notes,
    closure_reason: req.body.closure_reason,
    eta_date: req.body.eta_date,
    quantity_confirmed: req.body.quantity_confirmed,
  })

  if (!backorderProduct) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      `Backorder product ${req.params.id} was not found`
    )
  }

  res.json({
    backorder_product: backorderProduct,
  })
}
