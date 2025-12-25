import express from 'express';
import { OrderController } from '../controllers/orderController.js';
import { requireRole } from '../middleware/auth.js';

const router = express.Router();

// GET /api/orders - получить заказы (пользователь видит свои, администратор видит все)
router.get('/', OrderController.getAll);

// GET /api/orders/:id - получить заказ по ID с товарами
router.get('/:id', OrderController.getById);

// POST /api/orders - создать новый заказ
router.post('/', OrderController.create);

// PUT /api/orders/:id - обновить статус заказа (только администратор)
router.put('/:id', requireRole('admin'), OrderController.updateStatus);

// DELETE /api/orders/:id - отменить заказ
router.delete('/:id', OrderController.cancel);

export default router;
