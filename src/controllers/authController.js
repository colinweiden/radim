import { getDatabase } from '../config/database.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: process.env.EMAIL_PORT,
  secure: false,
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD
  }
});

export class AuthController {
  // POST /auth/register - регистрация нового пользователя
  static async register(req, res, next) {
    try {
      const { username, email, password, password_confirm } = req.body;

      // Валидация
      if (!username || !email || !password) {
        return res.status(400).json({ 
          error: 'Missing required fields: username, email, password' 
        });
      }

      if (password !== password_confirm) {
        return res.status(400).json({ error: 'Passwords do not match' });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }

      const db = getDatabase();

      // Проверяем, не существует ли пользователь
      const checkStmt = db.prepare('SELECT id FROM users WHERE username = ? OR email = ?');
      if (checkStmt.get(username, email)) {
        return res.status(409).json({ error: 'Username or email already exists' });
      }

      // Хешируем пароль
      const hashedPassword = await bcrypt.hash(password, 10);

      const stmt = db.prepare(`
        INSERT INTO users (username, email, password, role)
        VALUES (?, ?, ?, 'user')
      `);

      const result = stmt.run(username, email, hashedPassword);

      // Создаём JWT токен
      console.log('JWT_SECRET =', process.env.JWT_SECRET);
      const token = jwt.sign(
        { id: result.lastInsertRowid, username, email, role: 'user' },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
      );

      res.status(201).json({
        success: true,
        message: 'User registered successfully',
        token,
        user: {
          id: result.lastInsertRowid,
          username,
          email,
          role: 'user'
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // POST /auth/login - вход пользователя
  static async login(req, res, next) {
    try {
      const { email, password } = req.body;

      if (!email || !password) {
        return res.status(400).json({ 
          error: 'Missing required fields: email, password' 
        });
      }

      const db = getDatabase();
      const stmt = db.prepare('SELECT * FROM users WHERE email = ? AND is_active = 1');
      const user = stmt.get(email);

      if (!user) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      // Проверяем пароль
      const passwordMatch = await bcrypt.compare(password, user.password);
      if (!passwordMatch) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      // Создаём JWT токен
      console.log('JWT_SECRET =', process.env.JWT_SECRET);
      const token = jwt.sign(
        { id: user.id, username: user.username, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRE || '7d' }
      );

      res.json({
        success: true,
        message: 'Login successful',
        token,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          role: user.role
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // POST /auth/forgot-password - запрос на восстановление пароля
  static async forgotPassword(req, res, next) {
    try {
      const { email } = req.body;

      if (!email) {
        return res.status(400).json({ error: 'Email is required' });
      }

      const db = getDatabase();
      const stmt = db.prepare('SELECT * FROM users WHERE email = ?');
      const user = stmt.get(email);

      if (!user) {
        // Не раскрываем информацию о существовании пользователя
        return res.json({
          success: true,
          message: 'If email exists, reset link will be sent'
        });
      }

      // Генерируем токен восстановления
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetTokenHash = crypto.createHash('sha256').update(resetToken).digest('hex');
      const resetTokenExpires = Date.now() + 60 * 60 * 1000; // 1 час

      // Сохраняем токен в БД
      const updateStmt = db.prepare(`
        UPDATE users 
        SET reset_token = ?, reset_token_expires = ?
        WHERE id = ?
      `);
      updateStmt.run(resetTokenHash, resetTokenExpires, user.id);

      // Отправляем письмо
      const resetUrl = `http://localhost:${process.env.PORT}/api/auth/reset-password?token=${resetToken}`;
      
      try {
        await transporter.sendMail({
          from: process.env.EMAIL_USER,
          to: email,
          subject: 'Password Reset Request',
          html: `
            <h2>Password Reset Request</h2>
            <p>You requested a password reset. Click the link below to reset your password:</p>
            <a href="${resetUrl}" style="padding: 10px 20px; background-color: #007bff; color: white; text-decoration: none; border-radius: 5px;">
              Reset Password
            </a>
            <p>This link will expire in 1 hour.</p>
            <p>If you didn't request this, please ignore this email.</p>
          `
        });
      } catch (emailError) {
        console.error('Email sending failed:', emailError);
        // Не выходим с ошибкой, просто логируем
      }

      res.json({
        success: true,
        message: 'If email exists, reset link will be sent'
      });
    } catch (error) {
      next(error);
    }
  }

  // POST /auth/reset-password - восстановление пароля
  static async resetPassword(req, res, next) {
    try {
      const { token, password, password_confirm } = req.body;

      if (!token || !password || !password_confirm) {
        return res.status(400).json({ 
          error: 'Missing required fields: token, password, password_confirm' 
        });
      }

      if (password !== password_confirm) {
        return res.status(400).json({ error: 'Passwords do not match' });
      }

      if (password.length < 6) {
        return res.status(400).json({ error: 'Password must be at least 6 characters' });
      }

      // Хешируем токен для сравнения
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
      const now = Date.now();

      const db = getDatabase();
      const stmt = db.prepare(`
        SELECT * FROM users 
        WHERE reset_token = ? AND reset_token_expires > ?
      `);
      const user = stmt.get(tokenHash, now);

      if (!user) {
        return res.status(400).json({ error: 'Invalid or expired reset token' });
      }

      // Обновляем пароль
      const hashedPassword = await bcrypt.hash(password, 10);
      const updateStmt = db.prepare(`
        UPDATE users 
        SET password = ?, reset_token = NULL, reset_token_expires = NULL
        WHERE id = ?
      `);
      updateStmt.run(hashedPassword, user.id);

      res.json({
        success: true,
        message: 'Password reset successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}
