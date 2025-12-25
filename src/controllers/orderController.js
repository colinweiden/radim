import { getDatabase } from '../config/database.js';

export class OrderController {
  // GET /orders - получить все заказы (админ видит все, юзер видит свои)
  static getAll(req, res, next) {
    try {
      const db = getDatabase();
      let { page = 1, limit = 10, status } = req.query;
      
      page = Math.max(1, parseInt(page) || 1);
      limit = Math.min(100, Math.max(1, parseInt(limit) || 10));

      let query = 'SELECT * FROM orders WHERE 1=1';
      let countQuery = 'SELECT COUNT(*) as total FROM orders WHERE 1=1';
      const params = [];

      // Если не админ, показываем только свои заказы
      if (req.user.role !== 'admin') {
        query += ' AND user_id = ?';
        countQuery += ' AND user_id = ?';
        params.push(req.user.id);
      }

      if (status) {
        query += ' AND status = ?';
        countQuery += ' AND status = ?';
        params.push(status);
      }

      const countStmt = db.prepare(countQuery);
      const { total } = countStmt.get(...params);

      const offset = (page - 1) * limit;
      query += ` ORDER BY created_at DESC LIMIT ? OFFSET ?`;
      const stmt = db.prepare(query);
      const orders = stmt.all(...params, limit, offset);

      res.json({
        success: true,
        data: orders,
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

  // GET /orders/:id - получить заказ по ID с товарами
  static getById(req, res, next) {
    try {
      const { id } = req.params;
      const db = getDatabase();

      const orderStmt = db.prepare('SELECT * FROM orders WHERE id = ?');
      const order = orderStmt.get(id);

      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      // Проверяем права доступа
      if (req.user.role !== 'admin' && req.user.id !== order.user_id) {
        return res.status(403).json({ error: 'Forbidden: cannot access other orders' });
      }

      // Получаем товары в заказе
      const itemsStmt = db.prepare(`
        SELECT oi.id, oi.quantity, oi.price, p.name, p.description, p.image_url
        FROM order_items oi
        JOIN products p ON oi.product_id = p.id
        WHERE oi.order_id = ?
      `);
      const items = itemsStmt.all(id);

      res.json({
        success: true,
        data: {
          ...order,
          items
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // POST /orders - создать новый заказ
  static create(req, res, next) {
    try {
      const { items, shipping_address } = req.body;

      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Order items are required' });
      }

      const db = getDatabase();
      let totalPrice = 0;

      // Проверяем товары и считаем сумму
      for (const item of items) {
        const productStmt = db.prepare('SELECT * FROM products WHERE id = ?');
        const product = productStmt.get(item.product_id);

        if (!product) {
          return res.status(400).json({ error: `Product ${item.product_id} not found` });
        }

        if (product.quantity < item.quantity) {
          return res.status(400).json({ 
            error: `Insufficient quantity for product ${product.name}` 
          });
        }

        totalPrice += product.price * item.quantity;
      }

      // Создаём заказ
      const createOrderStmt = db.prepare(`
        INSERT INTO orders (user_id, status, total_price, shipping_address)
        VALUES (?, 'pending', ?, ?)
      `);

      const result = createOrderStmt.run(req.user.id, totalPrice, shipping_address || null);
      const orderId = result.lastInsertRowid;

      // Добавляем товары в заказ и уменьшаем количество
      const addItemStmt = db.prepare(`
        INSERT INTO order_items (order_id, product_id, quantity, price)
        VALUES (?, ?, ?, ?)
      `);

      const updateProductStmt = db.prepare(`
        UPDATE products SET quantity = quantity - ? WHERE id = ?
      `);

      for (const item of items) {
        const productStmt = db.prepare('SELECT price FROM products WHERE id = ?');
        const { price } = productStmt.get(item.product_id);

        addItemStmt.run(orderId, item.product_id, item.quantity, price);
        updateProductStmt.run(item.quantity, item.product_id);
      }

      res.status(201).json({
        success: true,
        data: {
          id: orderId,
          user_id: req.user.id,
          status: 'pending',
          total_price: totalPrice,
          items_count: items.length
        }
      });
    } catch (error) {
      next(error);
    }
  }

  // PUT /orders/:id - обновить статус заказа (только админ)
  static updateStatus(req, res, next) {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const validStatuses = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
      if (!validStatuses.includes(status)) {
        return res.status(400).json({ 
          error: `Invalid status. Must be one of: ${validStatuses.join(', ')}` 
        });
      }

      const db = getDatabase();
      const checkStmt = db.prepare('SELECT * FROM orders WHERE id = ?');
      if (!checkStmt.get(id)) {
        return res.status(404).json({ error: 'Order not found' });
      }

      const stmt = db.prepare(`
        UPDATE orders SET status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
      `);
      stmt.run(status, id);

      res.json({
        success: true,
        message: 'Order status updated successfully'
      });
    } catch (error) {
      next(error);
    }
  }

  // DELETE /orders/:id - отменить заказ (для pending заказов)
  static cancel(req, res, next) {
    try {
      const { id } = req.params;
      const db = getDatabase();

      const orderStmt = db.prepare('SELECT * FROM orders WHERE id = ?');
      const order = orderStmt.get(id);

      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      // Проверяем права доступа
      if (req.user.role !== 'admin' && req.user.id !== order.user_id) {
        return res.status(403).json({ error: 'Forbidden: cannot cancel other orders' });
      }

      if (order.status !== 'pending') {
        return res.status(400).json({ 
          error: 'Cannot cancel orders that are not pending' 
        });
      }

      // Возвращаем товары на склад
      const itemsStmt = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
      const items = itemsStmt.all(id);

      const updateProductStmt = db.prepare(`
        UPDATE products SET quantity = quantity + ? WHERE id = ?
      `);

      for (const item of items) {
        updateProductStmt.run(item.quantity, item.product_id);
      }

      // Обновляем статус на cancelled
      const updateOrderStmt = db.prepare(`
        UPDATE orders SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = ?
      `);
      updateOrderStmt.run(id);

      res.json({
        success: true,
        message: 'Order cancelled successfully'
      });
    } catch (error) {
      next(error);
    }
  }
}
