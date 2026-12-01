import express from 'express';
import { getAllFurniture, getFurnitureById } from '../controllers/furnitureController.js';

const router = express.Router();

router.get('/', getAllFurniture);
router.get('/:id', getFurnitureById);

export default router;
