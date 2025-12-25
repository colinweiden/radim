import express from 'express';
import { CategoryController } from '../controllers/categoryController.js';
import { requireRole } from '../middleware/auth.js';

const router = express.Router();

// GET /api/categories - получить все категории (публичный)
router.get('/', CategoryController.getAll);

// GET /api/categories/:id - получить категорию по ID (публичный)
router.get('/:id', CategoryController.getById);

// POST /api/categories - создать категорию (только администратор)
router.post('/', requireRole('admin'), CategoryController.create);

// PUT /api/categories/:id - обновить категорию (только администратор)
router.put('/:id', requireRole('admin'), CategoryController.update);

// DELETE /api/categories/:id - удалить категорию (только администратор)
router.delete('/:id', requireRole('admin'), CategoryController.delete);

export default router;
