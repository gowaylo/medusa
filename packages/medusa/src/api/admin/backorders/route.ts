import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"

import {
  backorderDatabase,
  ensureOpenCampaignsForDemand,
  listCampaigns,
  listOpenBackorderDemand,
} from "./repository"
import { buildBackorderDashboard } from "./utils"

export const GET = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const db = backorderDatabase(req.scope)
  const q = typeof req.query.q === "string" ? req.query.q : undefined
  const demand = await listOpenBackorderDemand(db, q)

  await ensureOpenCampaignsForDemand(db, demand)

  const campaigns = await listCampaigns(db)
  const dashboard = buildBackorderDashboard({ campaigns, demand })

  res.json({
    backorders: dashboard,
  })
}
