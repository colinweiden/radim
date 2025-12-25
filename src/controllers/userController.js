import { getDatabase } from '../config/database.js';
import bcrypt from 'bcrypt';

export class UserController {
  // GET /users - получить всех пользователей (только admin)
  static getAll(req, res, next) {
    try {
      const db = getDatabase();
      const { page = 1, limit = 10, role } = req.query;
      
      let query = 'SELECT id, username, email, role, first_name, last_name, phone, is_active, created_at FROM users WHERE 1=1';
      let countQuery = 'SELECT COUNT(*) as total FROM users WHERE 1=1';
      const params = [];

      if (role) {
        query += ' AND role = ?';
        countQuery += ' AND role = ?';
        params.push(role);
      }

      const countStmt = db.prepare(countQuery);
      const { total } = countStmt.get(...params);

      const offset = (parseInt(page) - 1) * parseInt(limit);
      query += ` LIMIT ? OFFSET ?`;
      
      const stmt = db.prepare(query);
      const users = stmt.all(...params, parseInt(limit), offset);

      res.json({
        success: true,
        data: users,
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total,
          pages: Math.ceil(total / parseInt(limit))
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /users/me - получить данные текущего пользователя
  static getCurrentUser(req, res, next) {
    try {
      const db = getDatabase();
      const stmt = db.prepare(`
        SELECT id, username, email, role, first_name, last_name, phone, address, is_active, created_at 
        FROM users 
        WHERE id = ?
      `);
      const user = stmt.get(req.user.id);

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }

  // GET /users/:id - получить пользователя по ID (только admin)
  static getById(req, res, next) {
    try {
      const { id } = req.params;
      const db = getDatabase();
      const stmt = db.prepare(`
        SELECT id, username, email, role, first_name, last_name, phone, address, is_active, created_at 
        FROM users 
        WHERE id = ?
      `);
      const user = stmt.get(id);

      if (!user) {
        return res.status(404).json({ error: 'User not found' });
      }

      res.json({ success: true, data: user });
    } catch (error) {
      next(error);
    }
  }

  // PUT /users/:id - обновить пользователя (только admin или сам пользователь)
  static update(req, res, next) {
    try {
      const { id } = req.params;
      const { first_name, last_name, phone, address } = req.body;

      // Проверяем права доступа
      if (req.user.role !== 'admin' && req.user.id !== parseInt(id)) {
        return res.status(403).json({ error: 'Forbidden: cannot modify other users' });
      }

      const db = getDatabase();
      const checkStmt = db.prepare('SELECT id FROM users WHERE id = ?');
      if (!checkStmt.get(id)) {
        return res.status(404).json({ error: 'User not found' });
      }

      const stmt = db.prepare(`
        UPDATE users
        SET 
          first_name = COALESCE(?, first_name),
          last_name = COALESCE(?, last_name),
          phone = COALESCE(?, phone),
          address = COALESCE(?, address),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);

      stmt.run(first_name || null, last_name || null, phone || null, address || null, id);

      res.json({
        success: true,
        message: 'User updated successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // PUT /users/:id/role - изменить роль пользователя (только admin)
  static updateRole(req, res, next) {
    try {
      const { id } = req.params;
      const { role } = req.body;

      if (!['user', 'admin'].includes(role)) {
        return res.status(400).json({ error: 'Invalid role' });
      }

      const db = getDatabase();
      const checkStmt = db.prepare('SELECT id FROM users WHERE id = ?');
      if (!checkStmt.get(id)) {
        return res.status(404).json({ error: 'User not found' });
      }

      const stmt = db.prepare('UPDATE users SET role = ? WHERE id = ?');
      stmt.run(role, id);

      res.json({
        success: true,
        message: 'User role updated successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // DELETE /users/:id - удалить пользователя (только admin)
  static delete(req, res, next) {
    try {
      const { id } = req.params;
      const db = getDatabase();

      const checkStmt = db.prepare('SELECT id FROM users WHERE id = ?');
      if (!checkStmt.get(id)) {
        return res.status(404).json({ error: 'User not found' });
      }

      const stmt = db.prepare('DELETE FROM users WHERE id = ?');
      stmt.run(id);

      res.json({
        success: true,
        message: 'User deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}
