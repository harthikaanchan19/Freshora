import { Router } from 'express';
import { requireAdmin } from '../middleware/auth.js';

const router = Router();

router.get('/me', requireAdmin, (req, res) => {
  res.json({ admin: req.admin });
});

export default router;
