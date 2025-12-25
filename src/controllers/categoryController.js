import { getDatabase } from '../config/database.js';

export class CategoryController {
  // GET /categories - получить все категории
  static getAll(req, res, next) {
    try {
      const db = getDatabase();
      const stmt = db.prepare('SELECT * FROM categories ORDER BY created_at DESC');
      const categories = stmt.all();
      
      res.json({
        success: true,
        count: categories.length,
        data: categories
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /categories/:id - получить категорию по ID
  static getById(req, res, next) {
    try {
      const { id } = req.params;
      const db = getDatabase();
      const stmt = db.prepare('SELECT * FROM categories WHERE id = ?');
      const category = stmt.get(id);

      if (!category) {
        return res.status(404).json({ error: 'Category not found' });
      }

      res.json({ success: true, data: category });
    } catch (error) {
      next(error);
    }
  }

  // POST /categories - создать новую категорию (только admin)
  static create(req, res, next) {
    try {
      const { name, description, image_url } = req.body;

      // Валидация
      if (!name || name.trim() === '') {
        return res.status(400).json({ error: 'Category name is required' });
      }

      const db = getDatabase();
      const stmt = db.prepare(`
        INSERT INTO categories (name, description, image_url)
        VALUES (?, ?, ?)
      `);

      const result = stmt.run(name, description || null, image_url || null);

      res.status(201).json({
        success: true,
        data: {
          id: result.lastInsertRowid,
          name,
          description,
          image_url
        }
      });
    } catch (error) {
      if (error.message.includes('UNIQUE constraint failed')) {
        return res.status(409).json({ error: 'Category name already exists' });
      }
      next(error);
    }
  }

  // PUT /categories/:id - обновить категорию (только admin)
  static update(req, res, next) {
    try {
      const { id } = req.params;
      const { name, description, image_url } = req.body;

      const db = getDatabase();
      
      // Проверяем, существует ли категория
      const checkStmt = db.prepare('SELECT * FROM categories WHERE id = ?');
      if (!checkStmt.get(id)) {
        return res.status(404).json({ error: 'Category not found' });
      }

      const stmt = db.prepare(`
        UPDATE categories 
        SET name = ?, description = ?, image_url = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);

      stmt.run(name || undefined, description || null, image_url || null, id);

      res.json({
        success: true,
        message: 'Category updated successfully'
      });
    } catch (error) {
      if (error.message.includes('UNIQUE constraint failed')) {
        return res.status(409).json({ error: 'Category name already exists' });
      }
      next(error);
    }
  }

  // DELETE /categories/:id - удалить категорию (только admin)
  static delete(req, res, next) {
    try {
      const { id } = req.params;
      const db = getDatabase();

      // Проверяем, существует ли категория
      const checkStmt = db.prepare('SELECT * FROM categories WHERE id = ?');
      if (!checkStmt.get(id)) {
        return res.status(404).json({ error: 'Category not found' });
      }

      const stmt = db.prepare('DELETE FROM categories WHERE id = ?');
      stmt.run(id);

      res.json({
        success: true,
        message: 'Category deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}
