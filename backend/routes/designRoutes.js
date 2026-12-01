import express from 'express';
import {
  createDesign,
  getUserDesigns,
  getDesignById,
  updateDesign,
  deleteDesign,
} from '../controllers/designController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

// All design endpoints require valid JWT authentication
router.use(authenticateToken);

router.post('/', createDesign);
router.get('/', getUserDesigns);
router.get('/:id', getDesignById);
router.put('/:id', updateDesign);
router.delete('/:id', deleteDesign);

export default router;
