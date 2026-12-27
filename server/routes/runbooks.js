import { Router } from 'express';
import { Runbook } from '../models/Runbook.js';
import { Service } from '../models/Service.js';
import { requireAuth } from '../middleware/auth.js';
import { logAudit, requireRole } from '../middleware/rbac.js';
import { AppError } from '../utils/AppError.js';
import { assertValidId, cleanText } from '../utils/validators.js';
import { buildPlatformState } from './overview.js';

const router = Router();
router.use(requireAuth);

router.post('/', requireRole('sre'), async (req, res) => {
  assertValidId(req.body.serviceId, 'service ID');
  const svc = await Service.findById(req.body.serviceId);
  if (!svc) throw new AppError('Service not found.', 404);

  const title = cleanText(req.body.title);
  if (title.length < 3) throw new AppError('Runbook title must be at least 3 characters.', 400);

  const steps = Array.isArray(req.body.steps)
    ? req.body.steps
        .map((st) => ({ text: cleanText(st.text), command: cleanText(st.command) }))
        .filter((st) => st.text)
    : [];

  await Runbook.create({
    service: svc._id,
    title,
    triggerCondition: cleanText(req.body.triggerCondition).slice(0, 200),
    escalationOwner: cleanText(req.body.escalationOwner).slice(0, 80),
    targetResponseMins: Math.max(1, Math.min(240, Number(req.body.targetResponseMins) || 15)),
    steps,
    updatedBy: req.user.name,
  });

  await logAudit(req.user, 'runbook', 'created', `${req.user.name} created runbook "${title}" for ${svc.name}`);
  res.status(201).json(await buildPlatformState());
});

router.delete('/:id', requireRole('sre'), async (req, res) => {
  assertValidId(req.params.id, 'runbook ID');
  await Runbook.findByIdAndDelete(req.params.id);
  res.json(await buildPlatformState());
});

export default router;
