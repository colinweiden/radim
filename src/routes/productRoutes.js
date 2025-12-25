import express from 'express';
import { ProductController } from '../controllers/productController.js';
import { requireRole } from '../middleware/auth.js';

const router = express.Router();

// GET /api/products - получить все товары (публичный)
router.get('/', ProductController.getAll);

// GET /api/products/:id - получить товар по ID (публичный)
router.get('/:id', ProductController.getById);

// POST /api/products - создать товар (только администратор)
router.post('/', requireRole('admin'), ProductController.create);

// PUT /api/products/:id - обновить товар (только администратор)
router.put('/:id', requireRole('admin'), ProductController.update);

// DELETE /api/products/:id - удалить товар (только администратор)
router.delete('/:id', requireRole('admin'), ProductController.delete);

export default router;
