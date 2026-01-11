const User = require("../models/User");
const Wallet = require("../models/Wallet");
const Transaction = require("../models/Transaction");

// Helper function to safely convert amount
function parseAmount(value) {
  const amount = Number(value);
  if (Number.isNaN(amount) || amount <= 0) return null;
  return amount;
}

// POST /api/wallet/create
async function createWallet(req, res) {
  try {
    const userId = req.session.userId;

    const existing = await Wallet.findOne({ user: userId });
    if (existing) {
      return res.status(409).json({ success: false, message: "Wallet already exists." });
    }

    const wallet = await Wallet.create({ user: userId, balance: 0 });

    return res.status(201).json({
      success: true,
      message: "Wallet created successfully.",
      wallet: { id: wallet._id, balance: wallet.balance }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
}

// GET /api/wallet/balance
async function getBalance(req, res) {
  try {
    const userId = req.session.userId;
    const wallet = await Wallet.findOne({ user: userId });

    if (!wallet) {
      return res.status(404).json({ success: false, message: "Wallet not found. Create wallet first." });
    }

    return res.json({ success: true, balance: wallet.balance });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
}

// POST /api/wallet/fund
async function fundWallet(req, res) {
  try {
    const amount = parseAmount(req.body.amount);
    if (!amount) {
      return res.status(400).json({ success: false, message: "Amount must be a number greater than 0." });
    }

    const userId = req.session.userId;
    const wallet = await Wallet.findOne({ user: userId });

    if (!wallet) {
      return res.status(404).json({ success: false, message: "Wallet not found. Create wallet first." });
    }

    wallet.balance += amount;
    await wallet.save();

    await Transaction.create({
      type: "FUND",
      amount,
      wallet: wallet._id,
      note: "Wallet funded"
    });

    return res.json({ success: true, message: "Wallet funded successfully.", balance: wallet.balance });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
}

// POST /api/wallet/withdraw
async function withdraw(req, res) {
  try {
    const amount = parseAmount(req.body.amount);
    if (!amount) {
      return res.status(400).json({ success: false, message: "Amount must be a number greater than 0." });
    }

    const userId = req.session.userId;
    const wallet = await Wallet.findOne({ user: userId });

    if (!wallet) {
      return res.status(404).json({ success: false, message: "Wallet not found. Create wallet first." });
    }

    if (wallet.balance < amount) {
      return res.status(400).json({ success: false, message: "Insufficient balance." });
    }

    wallet.balance -= amount;
    await wallet.save();

    await Transaction.create({
      type: "WITHDRAW",
      amount,
      wallet: wallet._id,
      note: "Wallet withdrawal"
    });

    return res.json({ success: true, message: "Withdrawal successful.", balance: wallet.balance });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
}

// POST /api/wallet/transfer
// For beginner simplicity, we transfer using recipient email
async function transfer(req, res) {
  try {
    const { recipientEmail, amount } = req.body;
    const cleanAmount = parseAmount(amount);

    if (!recipientEmail || !cleanAmount) {
      return res.status(400).json({
        success: false,
        message: "recipientEmail and amount (greater than 0) are required."
      });
    }

    const senderUserId = req.session.userId;

    const senderWallet = await Wallet.findOne({ user: senderUserId });
    if (!senderWallet) {
      return res.status(404).json({ success: false, message: "Your wallet not found. Create wallet first." });
    }

    if (senderWallet.balance < cleanAmount) {
      return res.status(400).json({ success: false, message: "Insufficient balance." });
    }

    const recipientUser = await User.findOne({ email: recipientEmail.toLowerCase() });
    if (!recipientUser) {
      return res.status(404).json({ success: false, message: "Recipient user not found." });
    }

    const recipientWallet = await Wallet.findOne({ user: recipientUser._id });
    if (!recipientWallet) {
      return res.status(404).json({ success: false, message: "Recipient has no wallet." });
    }

    // Simple update (not perfect for production, but okay for a beginner exam project)
    senderWallet.balance -= cleanAmount;
    recipientWallet.balance += cleanAmount;

    await senderWallet.save();
    await recipientWallet.save();

    await Transaction.create({
      type: "TRANSFER",
      amount: cleanAmount,
      fromWallet: senderWallet._id,
      toWallet: recipientWallet._id,
      note: `Transfer to ${recipientEmail.toLowerCase()}`
    });

    return res.json({
      success: true,
      message: "Transfer successful.",
      yourBalance: senderWallet.balance
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
}

// GET /api/wallet/transactions
async function transactionHistory(req, res) {
  try {
    const userId = req.session.userId;
    const wallet = await Wallet.findOne({ user: userId });

    if (!wallet) {
      return res.status(404).json({ success: false, message: "Wallet not found. Create wallet first." });
    }

    const tx = await Transaction.find({
      $or: [
        { wallet: wallet._id },
        { fromWallet: wallet._id },
        { toWallet: wallet._id }
      ]
    }).sort({ createdAt: -1 });

    return res.json({ success: true, transactions: tx });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
}

module.exports = {
  createWallet,
  getBalance,
  fundWallet,
  withdraw,
  transfer,
  transactionHistory
};
