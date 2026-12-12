import { Router, type RequestHandler } from 'express';
import {
  updateVendorStageRequestSchema,
  type UpdateVendorStageRequest,
  type UpdateVendorStageResponseDto,
} from '@vot/shared';
import { requireAuthenticatedCoordinator } from '../auth/auth.middleware.js';
import { validateBody } from '../middleware/validate.js';
import type { VendorService } from './vendor.service.js';

export function createVendorRouter(
  vendorService: VendorService,
  authMiddleware: RequestHandler,
): Router {
  const router = Router();

  router.use(authMiddleware);

  router.get('/', (_req, res) => {
    res.json(vendorService.listVendors());
  });

  router.patch('/:id/stage', validateBody(updateVendorStageRequestSchema), (req, res) => {
    const actor = requireAuthenticatedCoordinator(req);
    const body = req.body as UpdateVendorStageRequest;
    const vendorId = String(req.params.id);

    const vendor = vendorService.updateStage({
      vendorId,
      newStage: body.newStage,
      expectedVersion: body.expectedVersion,
      note: body.note,
      actor,
    });

    const response: UpdateVendorStageResponseDto = { vendor };
    res.json(response);
  });

  router.get('/:id/history', (req, res) => {
    const vendorId = String(req.params.id);
    res.json(vendorService.getVendorHistory(vendorId));
  });

  return router;
}
