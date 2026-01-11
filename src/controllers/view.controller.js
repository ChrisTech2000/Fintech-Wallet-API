const User = require("../models/User");
const Wallet = require("../models/Wallet");
const Transaction = require("../models/Transaction");

// Home page
function home(req, res) {
  res.render("index", { userId: req.session.userId || null });
}

// Signup page
function signupPage(req, res) {
  res.render("signup", { error: null });
}

// Login page
function loginPage(req, res) {
  res.render("login", { error: null });
}

// Dashboard page
async function dashboard(req, res) {
  const wallet = await Wallet.findOne({ user: req.session.userId });
  res.render("dashboard", { wallet });
}

async function fundPage(req, res) {
  const wallet = await Wallet.findOne({ user: req.session.userId });
  res.render("fund", { wallet, error: null, success: null });
}

async function transferPage(req, res) {
  const wallet = await Wallet.findOne({ user: req.session.userId });
  res.render("transfer", { wallet, error: null, success: null });
}

async function withdrawPage(req, res) {
  const wallet = await Wallet.findOne({ user: req.session.userId });
  res.render("withdraw", { wallet, error: null, success: null });
}

async function transactionsPage(req, res) {
  const wallet = await Wallet.findOne({ user: req.session.userId });
  if (!wallet) return res.redirect("/dashboard");

  const tx = await Transaction.find({
    $or: [
      { wallet: wallet._id },
      { fromWallet: wallet._id },
      { toWallet: wallet._id }
    ]
  }).sort({ createdAt: -1 });

  res.render("transactions", { wallet, tx });
}

module.exports = {
  home,
  signupPage,
  loginPage,
  dashboard,
  fundPage,
  transferPage,
  withdrawPage,
  transactionsPage
};
