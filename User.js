const mongoose = require("mongoose");

// ================= TRANSACTION SCHEMA =================
const transactionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ["deposit", "withdraw", "sent", "received"],
    required: true
  },
  amount: {
    type: Number,
    required: true,
    min: 0
  },
  date: {
    type: Date,
    default: Date.now
  }
});

// ================= USER SCHEMA =================
const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    trim: true
  },

  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },

  password: {
    type: String,
    required: true
  },

  accountNumber: {
    type: String,
    unique: true,
    required: true // ✅ important
  },

  balance: {
    type: Number,
    default: 0,
    min: 0
  },

  transactions: [transactionSchema]

}, {
  timestamps: true
});

module.exports = mongoose.model("User", userSchema);