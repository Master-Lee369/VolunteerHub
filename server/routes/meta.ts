import {Router, type Request, type Response} from 'express';
import {
  AVAILABILITY_OPTIONS,
  INTEREST_OPTIONS,
  SKILL_OPTIONS,
} from '../constants/metaOptions.ts';

const router = Router();

/**
 * GET /api/meta/options
 * Returns fixed lists for skills, interests, and availability options.
 */
router.get('/options', (_req: Request, res: Response) => {
  res.status(200).json({
    skills: [...SKILL_OPTIONS],
    interests: [...INTEREST_OPTIONS],
    availability: [...AVAILABILITY_OPTIONS],
  });
});

export default router;
