require("dotenv").config();

const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("./User");

const app = express();

// ================= CORS FIX (🔥 IMPORTANT) =================
app.use(cors({
  origin: [
    "http://localhost:3000",
    "https://banking-frontend-nine.vercel.app"
  ],
  methods: ["GET", "POST", "PUT", "DELETE"],
  credentials: true
}));

app.use(express.json());

// ================= DEBUG =================
app.use((req, res, next) => {
  console.log("Request:", req.method, req.url);
  next();
});

// ================= ROOT ROUTE (FIX "Cannot GET /") =================
app.get("/", (req, res) => {
  res.send("🚀 Banking Backend is Running");
});

// ================= UTIL =================
const generateAccountNumber = async () => {
  let acc;
  let exists = true;

  while (exists) {
    acc = "ACC" + Math.floor(100000000 + Math.random() * 900000000);
    const user = await User.findOne({ accountNumber: acc });
    if (!user) exists = false;
  }

  return acc;
};

// ================= DB CHECK =================
const checkDB = (res) => {
  if (mongoose.connection.readyState !== 1) {
    res.status(500).json({ error: "Database not connected yet. Try again." });
    return false;
  }
  return true;
};

// ================= AUTH =================

// REGISTER
app.post("/register", async (req, res) => {
  try {
    if (!checkDB(res)) return;

    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields required" });
    }

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const accountNumber = await generateAccountNumber();

    const user = new User({
      name,
      email,
      password: hashedPassword,
      accountNumber,
      balance: 0,
      transactions: []
    });

    await user.save();

    res.status(201).json({
      message: "User registered successfully",
      accountNumber
    });

  } catch (err) {
    console.log("REGISTER ERROR:", err);
    res.status(500).json({ error: "Server error while registering" });
  }
});

// LOGIN
app.post("/login", async (req, res) => {
  try {
    if (!checkDB(res)) return;

    const { email, password } = req.body;

    const user = await User.findOne({ email });
    if (!user) return res.status(404).json({ message: "User not found" });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) return res.status(400).json({ message: "Invalid credentials" });

    const token = jwt.sign(
      { id: user._id },
      process.env.JWT_SECRET || "secretkey",
      { expiresIn: "1h" }
    );

    res.json({ token, userId: user._id });

  } catch (err) {
    console.log("LOGIN ERROR:", err);
    res.status(500).json({ error: "Server error during login" });
  }
});

// ================= BANKING =================

// DEPOSIT
app.post("/deposit", async (req, res) => {
  try {
    if (!checkDB(res)) return;

    const { id, amount } = req.body;
    const amt = Number(amount);

    if (!id || isNaN(amt) || amt <= 0) {
      return res.status(400).json({ message: "Invalid amount" });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });

    user.balance += amt;
    user.transactions.push({ type: "deposit", amount: amt });

    await user.save();
    res.json(user);

  } catch (err) {
    console.log("DEPOSIT ERROR:", err);
    res.status(500).json({ error: "Deposit failed" });
  }
});

// WITHDRAW
app.post("/withdraw", async (req, res) => {
  try {
    if (!checkDB(res)) return;

    const { id, amount } = req.body;
    const amt = Number(amount);

    if (!id || isNaN(amt) || amt <= 0) {
      return res.status(400).json({ message: "Invalid amount" });
    }

    const user = await User.findById(id);
    if (!user) return res.status(404).json({ message: "User not found" });

    if (user.balance < amt) {
      return res.status(400).json({ message: "Insufficient balance" });
    }

    user.balance -= amt;
    user.transactions.push({ type: "withdraw", amount: amt });

    await user.save();
    res.json(user);

  } catch (err) {
    console.log("WITHDRAW ERROR:", err);
    res.status(500).json({ error: "Withdraw failed" });
  }
});

// TRANSFER
app.post("/transfer", async (req, res) => {
  try {
    if (!checkDB(res)) return;

    const { fromId, toAccountNumber, amount } = req.body;
    const amt = Number(amount);

    if (!fromId || !toAccountNumber || isNaN(amt) || amt <= 0) {
      return res.status(400).json({ message: "Invalid data" });
    }

    const sender = await User.findById(fromId);
    const receiver = await User.findOne({ accountNumber: toAccountNumber });

    if (!sender || !receiver) {
      return res.status(404).json({ message: "User not found" });
    }

    if (sender.accountNumber === toAccountNumber) {
      return res.status(400).json({ message: "Cannot transfer to same account" });
    }

    if (sender.balance < amt) {
      return res.status(400).json({ message: "Insufficient balance" });
    }

    sender.balance -= amt;
    receiver.balance += amt;

    sender.transactions.push({ type: "sent", amount: amt });
    receiver.transactions.push({ type: "received", amount: amt });

    await sender.save();
    await receiver.save();

    res.json(sender);

  } catch (err) {
    console.log("TRANSFER ERROR:", err);
    res.status(500).json({ error: "Transfer failed" });
  }
});

// GET USER
app.get("/user/:id", async (req, res) => {
  try {
    if (!checkDB(res)) return;

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: "User not found" });

    res.json(user);

  } catch (err) {
    res.status(500).json({ error: "Failed to fetch user" });
  }
});

// ================= START SERVER =================

mongoose.connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected ✅");

    const PORT = process.env.PORT || 5001;

    app.listen(PORT, () => {
      console.log(`Server running on port ${PORT}`);
    });
  })
  .catch(err => {
    console.error("MongoDB connection error ❌:", err);
  });