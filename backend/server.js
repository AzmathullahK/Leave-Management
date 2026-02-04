const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { sequelize, User, LeaveRequest } = require('./db');
const { Op } = require('sequelize'); 
const config = require('./config');

const app = express();
app.use(cors());
app.use(express.json());

// --- MIDDLEWARE ---
const verifyToken = (req, res, next) => {
  const authHeader = req.headers['authorization'] || req.headers['Authorization'];
  if (!authHeader || !authHeader.startsWith('Bearer ')) return res.status(401).json({ error: 'No token provided' });
  const token = authHeader.split(' ')[1];
  jwt.verify(token, config.jwtSecret, (err, decoded) => {
    if (err) return res.status(401).json({ error: 'Invalid token' });
    req.user = decoded; 
    next();
  });
};

const verifyManagerOrHR = (req, res, next) => {
  if (req.user.role !== 'manager' && req.user.role !== 'hr') return res.status(403).json({ error: 'Access denied' });
  next();
};

const verifyHR = (req, res, next) => {
  if (req.user.role !== 'hr') return res.status(403).json({ error: 'Access denied - HR only' });
  next();
};

// --- AUTH / USER ROUTES ---
app.post('/api/auth/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    const user = await User.findOne({ where: { username } });
    if (!user || !(await bcrypt.compare(password, user.password))) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: user.id, role: user.role }, config.jwtSecret, { expiresIn: '1h' });
    res.json({ token, role: user.role });
  } catch (err) { res.status(500).json({ error: 'Server error' }); }
});

app.post('/api/auth/register', verifyToken, verifyHR, async (req, res) => {
  try {
    const { username, password, role, managerId } = req.body;
    const existingUser = await User.findOne({ where: { username } });
    if (existingUser) return res.status(400).json({ error: 'Username taken' });
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({ username, password: hashedPassword, role: role || 'employee', managerId: managerId || null });
    res.status(201).json({ message: 'User created!', user });
  } catch (err) { res.status(400).json({ error: err.message }); }
});

app.get('/api/auth/users', verifyToken, verifyManagerOrHR, async (req, res) => {
  try {
    const users = await User.findAll({ attributes: ['id', 'username', 'role', 'managerId'], order: [['username', 'ASC']] });
    res.json(users);
  } catch (err) { res.status(500).json({ error: 'Failed to fetch users' }); }
});

// --- LEAVE ROUTES ---
app.get('/api/leaves/dashboard', verifyToken, async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    const leaves = await LeaveRequest.findAll({ where: { UserId: req.user.id }, order: [['createdAt', 'DESC']] });

    const calculateUsed = (typeStr) => {
      return leaves
        .filter(l => l.type.toLowerCase().includes(typeStr.toLowerCase()) && l.status === 'approved')
        .reduce((sum, l) => {
          const start = new Date(l.startDate);
          const end = new Date(l.endDate);
          return sum + (Math.ceil((end - start) / (1000 * 60 * 60 * 24)) + 1);
        }, 0);
    };

    res.json({
      balance: { 
        annual: (user.annualBalance || 0) - calculateUsed('annual'),
        sick: (user.sickBalance || 0) - calculateUsed('sick'),
        casual: (user.casualBalance || 0) - calculateUsed('casual'),
      },
      leaves: leaves 
    });
  } catch (err) { res.status(500).json({ error: 'Failed to fetch dashboard data' }); }
});

app.post('/api/leaves/apply', verifyToken, async (req, res) => {
  try {
    const { type, startDate, endDate, reason } = req.body;
    const leave = await LeaveRequest.create({ type, startDate, endDate, reason, status: 'pending', UserId: req.user.id });
    res.status(201).json({ message: 'Leave applied successfully', leave });
  } catch (err) { res.status(400).json({ error: 'Failed to submit leave request' }); }
});

// Pending Route
app.get('/api/leaves/pending', verifyToken, verifyManagerOrHR, async (req, res) => {
  try {
    let whereClause = { status: 'pending' };
    
    // Check if the requester is a manager
    if (req.user.role === 'manager') {
      // Find all employees reporting to THIS manager
      const reports = await User.findAll({ 
        where: { managerId: req.user.id },
        attributes: ['id'] 
      });

      // Extract IDs into an array
      const reportIds = reports.map(u => u.id);
      
      // If manager has NO reports, return empty array immediately to avoid crash
      if (reportIds.length === 0) {
        return res.json([]);
      }
      
      // Only show leaves for these report IDs
      whereClause.UserId = { [Op.in]: reportIds };
    }

    const pendingLeaves = await LeaveRequest.findAll({
      where: whereClause,
      include: [{ 
        model: User, 
        attributes: ['username', 'role', 'managerId'] // Added managerId for frontend safety
      }],
      order: [['createdAt', 'ASC']]
    });
    
    res.json(pendingLeaves);
  } catch (err) {
    console.error("Pending Route Error:", err); // Logs the actual error to your terminal
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// --- NEW: WITHDRAW ROUTE ---
app.patch('/api/leaves/withdraw/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params;
    const leave = await LeaveRequest.findOne({ where: { id, UserId: req.user.id } });

    if (!leave) return res.status(404).json({ error: 'Leave request not found' });
    if (leave.status !== 'pending') return res.status(400).json({ error: 'Only pending requests can be withdrawn' });

    leave.status = 'withdrawn';
    await leave.save();

    res.json({ message: 'Request withdrawn successfully', leave });
  } catch (err) {
    res.status(500).json({ error: 'Failed to withdraw request' });
  }
});

// Fix the All/History Route
app.get('/api/leaves/all', verifyToken, verifyManagerOrHR, async (req, res) => {
  try {
    const leaves = await LeaveRequest.findAll({ 
      // ADD managerId to the attributes below
      include: [{ model: User, attributes: ['username', 'role', 'managerId'] }], 
      order: [['createdAt', 'DESC']] 
    });
    res.json(leaves);
  } catch (err) { res.status(500).json({ error: 'Failed' }); }
});
// Add this to your server.js
app.post('/api/leaves/action', verifyToken, verifyManagerOrHR, async (req, res) => {
  try {
    // We get 'id' and 'remarks' from the frontend (manager-dashboard.ts)
    const { id, status, remarks } = req.body;
    
    // 1. Find the request by id
    const leave = await LeaveRequest.findByPk(id);
    if (!leave) return res.status(404).json({ error: 'Leave request not found' });

    // 2. Update the status
    leave.status = status;

    // 3. MAP THE DATA:
    // Take the 'remarks' text from the frontend and 
    // put it in the 'rejectionReason' column of your database
    leave.rejectionReason = remarks || null; 

    // 4. Save to database
    await leave.save();

    res.json({ message: `Leave ${status} successfully`, leave });
  } catch (err) {
    console.error("Database Save Error:", err);
    res.status(500).json({ error: 'Failed to update leave status' });
  }
});

app.get('/api/leaves/hr-stats', verifyToken, verifyHR, async (req, res) => {
  try {
    const stats = {
      totalEmployees: await User.count({ where: { role: 'employee' } }),
      pendingGlobal: await LeaveRequest.count({ where: { status: 'pending' } }),
      approvedMonth: 0,
      onLeaveToday: 0
    };
    res.json(stats);
  } catch (err) { res.status(500).json({ error: 'Stats error' }); }
});

// PUT update global policy
app.put('/api/leaves/policy', verifyToken, verifyManagerOrHR, async (req, res) => {
  try {
    const { annual, sick, casual, flexi } = req.body;

    // Option A: If you have a GlobalSettings table
    // await GlobalSettings.update({ annual, sick, casual, flexi }, { where: { id: 1 } });

    // Option B: If you just want to update all existing users' balances
    await User.update({
      annualBalance: annual,
      sickBalance: sick,
      casualBalance: casual
    }, { where: { role: 'employee' } });

    res.json({ message: 'Global Policy Updated successfully' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Database update failed' });
  }
});

// server.js
app.get('/api/leaves/all', verifyToken, verifyManagerOrHR, async (req, res) => {
  try {
    const leaves = await LeaveRequest.findAll({ 
      // CRITICAL: Include managerId in the attributes list below
      include: [{ 
        model: User, 
        attributes: ['username', 'role', 'managerId'] 
      }], 
      order: [['createdAt', 'DESC']] 
    });
    res.json(leaves);
  } catch (err) { 
    res.status(500).json({ error: 'Fetch failed' }); 
  }
});

// server.js
app.put('/api/auth/users/:userId/hierarchy', verifyToken, verifyHR, async (req, res) => {
  try {
    const { userId } = req.params;
    const { managerId } = req.body;

    const user = await User.findByPk(userId);
    if (!user) return res.status(404).json({ error: 'User not found' });

    // Update the managerId field in the database
    user.managerId = managerId;
    await user.save();

    res.json({ message: 'Hierarchy updated successfully', user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Failed to update hierarchy' });
  }
});

app.get('/bulk-setup', async (req, res) => {
  try {
    // Note: If using Postgres, use "TRUNCATE TABLE ... CASCADE"
    // For SQLite, use separate deletes:
    await LeaveRequest.destroy({ where: {}, truncate: true });
    await User.destroy({ where: {}, cascade: true }); 
    
    const password = await bcrypt.hash('password123', 10);
    const hr = await User.create({ username: 'Admin_HR', password, role: 'hr' });
    const mgr = await User.create({ username: 'Manager_Alice', password, role: 'manager' });
    await User.create({ username: 'Emp_John', password, role: 'employee', managerId: mgr.id, annualBalance: 22, sickBalance: 10, casualBalance: 7, flexiBalance: 5 });
    res.send('<h1>Success!</h1><p>Database rebuilt. Log in with Admin_HR / password123</p>');
  } catch (err) { res.status(500).send(err.message); }
});

sequelize.sync({ alter: true }).then(() => {
  app.listen(3000, () => console.log('Server running on http://localhost:3000'));
});