import express from 'express';
import { AuthController } from '../controllers/authController.js';

const router = express.Router();

// POST /api/auth/register - регистрация
router.post('/register', AuthController.register);

// POST /api/auth/login - вход
router.post('/login', AuthController.login);

// POST /api/auth/forgot-password - запрос на восстановление пароля
router.post('/forgot-password', AuthController.forgotPassword);

// POST /api/auth/reset-password - восстановление пароля
router.post('/reset-password', AuthController.resetPassword);

export default router;
