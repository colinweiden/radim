import express from 'express';
import { UserController } from '../controllers/userController.js';
import { requireRole } from '../middleware/auth.js';

const router = express.Router();

// GET /api/users/me - получить профиль текущего пользователя
router.get('/me', UserController.getCurrentUser);

// GET /api/users - получить всех пользователей (только администратор)
router.get('/', requireRole('admin'), UserController.getAll);

// GET /api/users/:id - получить пользователя по ID (только администратор)
router.get('/:id', requireRole('admin'), UserController.getById);

// PUT /api/users/:id - обновить пользователя (только администратор или сам пользователь)
router.put('/:id', UserController.update);

// PUT /api/users/:id/role - изменить роль пользователя (только администратор)
router.put('/:id/role', requireRole('admin'), UserController.updateRole);

// DELETE /api/users/:id - удалить пользователя (только администратор)
router.delete('/:id', requireRole('admin'), UserController.delete);

export default router;
