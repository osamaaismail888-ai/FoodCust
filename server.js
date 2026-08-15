const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const cors = require('cors');
const socketIO = require('socket.io');
const http = require('http');

dotenv.config();

const app = express();
const server = http.createServer(app);
const io = socketIO(server, {
  cors: { origin: "*" }
});

// Middleware
app.use(cors());
app.use(express.json());

// Connect to MongoDB
mongoose.connect(process.env.MONGODB_LOCAL || process.env.MONGODB_URI)
  .then(() => console.log('✅ Database Connected'))
  .catch(err => console.log('❌ Database Error:', err));

// Database Schemas
const UserSchema = new mongoose.Schema({
  name: String,
  email: { type: String, unique: true },
  phone: String,
  password: String,
  userType: { type: String, enum: ['customer', 'restaurant', 'driver', 'admin'] },
  address: String,
  rating: { type: Number, default: 5 },
  createdAt: { type: Date, default: Date.now }
});

const PricingSchema = new mongoose.Schema({
  baseFee: { type: Number, default: 20 },
  perKmFee: { type: Number, default: 1.5 },
  minFee: { type: Number, default: 10 },
  maxFee: { type: Number, default: 50 },
  restaurantCommission: { type: Number, default: 10 },
  driverPercentage: { type: Number, default: 70 },
  updatedAt: { type: Date, default: Date.now }
});

const OrderSchema = new mongoose.Schema({
  customerId: String,
  restaurantId: String,
  driverId: String,
  items: Array,
  totalAmount: Number,
  deliveryFee: Number,
  status: { type: String, default: 'pending' },
  createdAt: { type: Date, default: Date.now }
});

const User = mongoose.model('User', UserSchema);
const Pricing = mongoose.model('Pricing', PricingSchema);
const Order = mongoose.model('Order', OrderSchema);

// APIs

// 1. Get Pricing
app.get('/api/pricing', async (req, res) => {
  try {
    let pricing = await Pricing.findOne();
    if (!pricing) {
      pricing = new Pricing();
      await pricing.save();
    }
    res.json({ status: 'success', data: pricing });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// 2. Update Pricing (Admin)
app.post('/api/pricing/update', async (req, res) => {
  try {
    const { baseFee, perKmFee, minFee, maxFee, restaurantCommission, driverPercentage } = req.body;
    
    let pricing = await Pricing.findOne();
    if (!pricing) pricing = new Pricing();
    
    if (baseFee) pricing.baseFee = baseFee;
    if (perKmFee) pricing.perKmFee = perKmFee;
    if (minFee) pricing.minFee = minFee;
    if (maxFee) pricing.maxFee = maxFee;
    if (restaurantCommission) pricing.restaurantCommission = restaurantCommission;
    if (driverPercentage) pricing.driverPercentage = driverPercentage;
    
    pricing.updatedAt = new Date();
    await pricing.save();
    
    res.json({ status: 'success', message: 'تم تحديث الأسعار', data: pricing });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// 3. Register User
app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, phone, password, userType, address } = req.body;
    
    const user = new User({ name, email, phone, password, userType, address });
    await user.save();
    
    res.status(201).json({ status: 'success', message: 'تم التسجيل', data: user });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// 4. Login
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await User.findOne({ email });
    if (!user || user.password !== password) {
      return res.status(401).json({ status: 'error', message: 'بيانات غير صحيحة' });
    }
    
    res.json({ status: 'success', message: 'تم الدخول', data: user });
  } catch (error) {
    res.status(500).json({ status: 'error', message: error.message });
  }
});

// 5. Health Check
app.get('/api/health', (req, res) => {
  res.json({ status: 'success', message: '✅ Server OK', timestamp: new Date() });
});

// WebSocket
io.on('connection', (socket) => {
  console.log('✅ Connected:', socket.id);
  
  socket.on('join-order', (orderId) => {
    socket.join(`order-${orderId}`);
  });
  
  socket.on('order-update', (data) => {
    io.to(`order-${data.orderId}`).emit('updated', data);
  });
  
  socket.on('disconnect', () => {
    console.log('❌ Disconnected:', socket.id);
  });
});

// Start Server
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`🚀 FoodCust Server running on http://localhost:${PORT}`);
});
