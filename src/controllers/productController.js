import { getDatabase } from '../config/database.js';

export class ProductController {
  // GET /products - получить все товары с пагинацией и фильтром по категории
  static getAll(req, res, next) {
    try {
      const db = getDatabase();
      let { page = 1, limit = 10, category_id, search } = req.query;
      
      page = Math.max(1, parseInt(page) || 1);
      limit = Math.min(100, Math.max(1, parseInt(limit) || 10));
      
      let query = 'SELECT * FROM products WHERE 1=1';
      let countQuery = 'SELECT COUNT(*) as total FROM products WHERE 1=1';
      const params = [];

      if (category_id) {
        query += ' AND category_id = ?';
        countQuery += ' AND category_id = ?';
        params.push(category_id);
      }

      if (search) {
        query += ' AND (name LIKE ? OR description LIKE ?)';
        countQuery += ' AND (name LIKE ? OR description LIKE ?)';
        const searchParam = `%${search}%`;
        params.push(searchParam, searchParam);
      }

      // Общее количество
      const countStmt = db.prepare(countQuery);
      const { total } = countStmt.get(...params);

      // Получаем товары
      const offset = (page - 1) * limit;
      query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
      const stmt = db.prepare(query);
      const products = stmt.all(...params, limit, offset);

      res.json({
        success: true,
        data: products,
        pagination: {
          page,
          limit,
          total,
          pages: Math.ceil(total / limit)
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // GET /products/:id - получить товар по ID
  static getById(req, res, next) {
    try {
      const { id } = req.params;
      const db = getDatabase();
      const stmt = db.prepare(`
        SELECT p.*, c.name as category_name 
        FROM products p
        LEFT JOIN categories c ON p.category_id = c.id
        WHERE p.id = ?
      `);
      const product = stmt.get(id);

      if (!product) {
        return res.status(404).json({ error: 'Product not found' });
      }

      res.json({ success: true, data: product });
    } catch (error) {
      next(error);
    }
  }

  // POST /products - создать новый товар (только admin)
  static create(req, res, next) {
    try {
      const { name, description, price, quantity, category_id, image_url } = req.body;

      // Валидация
      if (!name || !price || !category_id) {
        return res.status(400).json({ 
          error: 'Missing required fields: name, price, category_id' 
        });
      }

      if (isNaN(price) || price < 0) {
        return res.status(400).json({ error: 'Price must be a positive number' });
      }

      const db = getDatabase();
      
      // Проверяем, существует ли категория
      const categoryCheck = db.prepare('SELECT id FROM categories WHERE id = ?');
      if (!categoryCheck.get(category_id)) {
        return res.status(400).json({ error: 'Category not found' });
      }

      const stmt = db.prepare(`
        INSERT INTO products (name, description, price, quantity, category_id, image_url)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      const result = stmt.run(
        name, 
        description || null, 
        price, 
        quantity || 0, 
        category_id,
        image_url || null
      );

      res.status(201).json({
        success: true,
        data: {
          id: result.lastInsertRowid,
          name,
          description,
          price,
          quantity,
          category_id,
          image_url
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // PUT /products/:id - обновить товар (только admin)
  static update(req, res, next) {
    try {
      const { id } = req.params;
      const { name, description, price, quantity, category_id, image_url } = req.body;

      const db = getDatabase();
      
      // Проверяем, существует ли товар
      const checkStmt = db.prepare('SELECT * FROM products WHERE id = ?');
      if (!checkStmt.get(id)) {
        return res.status(404).json({ error: 'Product not found' });
      }

      // Если изменяем категорию, проверяем её существование
      if (category_id) {
        const categoryCheck = db.prepare('SELECT id FROM categories WHERE id = ?');
        if (!categoryCheck.get(category_id)) {
          return res.status(400).json({ error: 'Category not found' });
        }
      }

      const stmt = db.prepare(`
        UPDATE products 
        SET 
          name = COALESCE(?, name),
          description = COALESCE(?, description),
          price = COALESCE(?, price),
          quantity = COALESCE(?, quantity),
          category_id = COALESCE(?, category_id),
          image_url = COALESCE(?, image_url),
          updated_at = CURRENT_TIMESTAMP
        WHERE id = ?
      `);

      stmt.run(name || null, description || null, price || null, quantity || null, category_id || null, image_url || null, id);

      res.json({
        success: true,
        message: 'Product updated successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // DELETE /products/:id - удалить товар (только admin)
  static delete(req, res, next) {
    try {
      const { id } = req.params;
      const db = getDatabase();

      const checkStmt = db.prepare('SELECT * FROM products WHERE id = ?');
      if (!checkStmt.get(id)) {
        return res.status(404).json({ error: 'Product not found' });
      }

      const stmt = db.prepare('DELETE FROM products WHERE id = ?');
      stmt.run(id);

      res.json({
        success: true,
        message: 'Product deleted successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}
