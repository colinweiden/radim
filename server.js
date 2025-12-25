import dotenv from 'dotenv';
dotenv.config();
console.log('FROM SERVER.JS JWT_SECRET =', process.env.JWT_SECRET);
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDatabase } from './src/config/database.js';
import { authMiddleware } from './src/middleware/auth.js';
import { errorHandler } from './src/middleware/errorHandler.js';


// Routes
import productRoutes from './src/routes/productRoutes.js';
import categoryRoutes from './src/routes/categoryRoutes.js';
import userRoutes from './src/routes/userRoutes.js';
import orderRoutes from './src/routes/orderRoutes.js';
import authRoutes from './src/routes/authRoutes.js';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Статические файлы
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use('/public', express.static(path.join(__dirname, 'public')));

// Инициализация БД
initDatabase();

// Auth middleware (применяется ко всем маршрутам кроме auth)
app.use('/api/auth', authRoutes);
app.use('/api', authMiddleware);

// Routes
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/users', userRoutes);
app.use('/api/orders', orderRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Server is running' });
});

// Error handling middleware (должна быть последней)
app.use(errorHandler);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found' });
});

app.listen(PORT, () => {
  console.log(`🚀 Server is running on http://localhost:${PORT}`);
  console.log(`📝 Health check: http://localhost:${PORT}/health`);
});
