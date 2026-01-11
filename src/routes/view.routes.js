const router = require("express").Router();
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const Wallet = require("../models/Wallet");
const Transaction = require("../models/Transaction");
const requireAuth = require("../middleware/requireAuth");
const views = require("../controllers/view.controller");
const jwt = require("jsonwebtoken");
const { sendEmail } = require("../utils/mailer");



// Pages
router.get("/", views.home);
router.get("/signup", views.signupPage);
router.get("/login", views.loginPage);

// Signup form action (simple)
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.render("signup", { error: "All fields are required." });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.render("signup", { error: "Email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash,
      isEmailVerified: false
    });

    const emailToken = jwt.sign(
      { userId: user._id, purpose: "verify" },
      process.env.JWT_EMAIL_SECRET,
      { expiresIn: "1h" }
    );

    const link = `${process.env.BASE_URL}/verify-email?token=${emailToken}`;
    console.log("Verify Link :", link)

    await sendEmail(
      user.email,
      "Verify your email",
      `
        <p>Hello ${user.name},</p>
        <p>Click the link below to verify your email:</p>
        <p><a href="${link}">Verify Email</a></p>
        <p>Or copy this link:</p>
        <p>${link}</p>
        <p>This link expires in 1 hour.</p>
      `
    );

    return res.render("check_email", { email: user.email });
  } catch (err) {
    return res.render("signup", { error: "Signup failed." });
  }
});


// Login form action (simple)
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) return res.render("login", { error: "Invalid email or password." });

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) return res.render("login", { error: "Invalid email or password." });


    if (!user.isEmailVerified) {
         return res.render("login", { error: "Please verify your email before logging in." });
    }


    req.session.userId = user._id;
    return res.redirect("/dashboard");
  } catch (err) {
    return res.render("login", { error: "Login failed." });
  }
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => res.redirect("/"));
});

// Dashboard and wallet pages
router.get("/dashboard", requireAuth, views.dashboard);

// Create wallet button
router.post("/wallet/create", requireAuth, async (req, res) => {
  const existing = await Wallet.findOne({ user: req.session.userId });
  if (!existing) await Wallet.create({ user: req.session.userId, balance: 0 });
  res.redirect("/dashboard");
});

// Fund page and action
router.get("/fund", requireAuth, views.fundPage);
router.post("/fund", requireAuth, async (req, res) => {
  const amount = Number(req.body.amount);
  const wallet = await Wallet.findOne({ user: req.session.userId });

  if (!wallet) return res.redirect("/dashboard");
  if (Number.isNaN(amount) || amount <= 0) {
    return res.render("fund", { wallet, error: "Amount must be greater than 0.", success: null });
  }

  wallet.balance += amount;
  await wallet.save();

  await Transaction.create({ type: "FUND", amount, wallet: wallet._id, note: "Wallet funded" });

  res.render("fund", { wallet, error: null, success: "Funded successfully." });
});

// Transfer page and action
router.get("/transfer", requireAuth, views.transferPage);
router.post("/transfer", requireAuth, async (req, res) => {
  const recipientEmail = (req.body.recipientEmail || "").toLowerCase();
  const amount = Number(req.body.amount);

  const wallet = await Wallet.findOne({ user: req.session.userId });

  if (!wallet) return res.redirect("/dashboard");
  if (!recipientEmail || Number.isNaN(amount) || amount <= 0) {
    return res.render("transfer", { wallet, error: "Enter recipient email and valid amount.", success: null });
  }

  if (wallet.balance < amount) {
    return res.render("transfer", { wallet, error: "Insufficient balance.", success: null });
  }

  const recipientUser = await User.findOne({ email: recipientEmail });
  if (!recipientUser) {
    return res.render("transfer", { wallet, error: "Recipient not found.", success: null });
  }

  const recipientWallet = await Wallet.findOne({ user: recipientUser._id });
  if (!recipientWallet) {
    return res.render("transfer", { wallet, error: "Recipient has no wallet.", success: null });
  }

  wallet.balance -= amount;
  recipientWallet.balance += amount;

  await wallet.save();
  await recipientWallet.save();

  await Transaction.create({
    type: "TRANSFER",
    amount,
    fromWallet: wallet._id,
    toWallet: recipientWallet._id,
    note: `Transfer to ${recipientEmail}`
  });

  const updatedWallet = await Wallet.findOne({ user: req.session.userId });
  res.render("transfer", { wallet: updatedWallet, error: null, success: "Transfer successful." });
});

// Withdraw page and action
router.get("/withdraw", requireAuth, views.withdrawPage);
router.post("/withdraw", requireAuth, async (req, res) => {
  const amount = Number(req.body.amount);
  const wallet = await Wallet.findOne({ user: req.session.userId });

  if (!wallet) return res.redirect("/dashboard");

  if (Number.isNaN(amount) || amount <= 0) {
    return res.render("withdraw", { wallet, error: "Amount must be greater than 0.", success: null });
  }

  if (wallet.balance < amount) {
    return res.render("withdraw", { wallet, error: "Insufficient balance.", success: null });
  }

  wallet.balance -= amount;
  await wallet.save();

  await Transaction.create({ type: "WITHDRAW", amount, wallet: wallet._id, note: "Wallet withdrawal" });

  res.render("withdraw", { wallet, error: null, success: "Withdrawal successful." });
});

// Transactions page
router.get("/transactions", requireAuth, views.transactionsPage);


router.get("/verify-email", async (req, res) => {
  try {
    const token = req.query.token;
    if (!token) return res.send("Token missing.");

    const decoded = jwt.verify(token, process.env.JWT_EMAIL_SECRET);
    if (decoded.purpose !== "verify") return res.send("Invalid token.");

    const user = await User.findById(decoded.userId);
    if (!user) return res.send("User not found.");

    user.isEmailVerified = true;
    await user.save();

    return res.send('Email verified successfully. You can now <a href="/login">login</a>.');
  } catch (err) {
    return res.send("Invalid or expired token.");
  }
});



router.get("/forgot-password", (req, res) => {
  res.render("forgot_password", { error: null, success: null });
});

router.post("/forgot-password", async (req, res) => {
  try {
    const email = (req.body.email || "").toLowerCase();
    if (!email) {
      return res.render("forgot_password", { error: "Email is required.", success: null });
    }

    const user = await User.findOne({ email });

    // Always show the same success message for security
    if (!user) {
      return res.render("forgot_password", {
        error: null,
        success: "If that email exists, a reset link has been sent."
      });
    }

    const resetToken = jwt.sign(
      { userId: user._id, purpose: "reset" },
      process.env.JWT_RESET_SECRET,
      { expiresIn: "15m" }
    );

    const link = `${process.env.BASE_URL}/reset-password?token=${resetToken}`;

    await sendEmail(
      user.email,
      "Reset your password",
      `
        <p>Hello ${user.name},</p>
        <p>Click the link below to reset your password:</p>
        <p><a href="${link}">Reset Password</a></p>
        <p>This link expires in 15 minutes.</p>
      `
    );

    return res.render("forgot_password", {
      error: null,
      success: "If that email exists, a reset link has been sent."
    });
  } catch (err) {
    return res.render("forgot_password", { error: "Something went wrong.", success: null });
  }
});

router.get("/reset-password", (req, res) => {
  const token = req.query.token;
  res.render("reset_password", { token, error: null, success: null });
});

router.post("/reset-password", async (req, res) => {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.render("reset_password", { token, error: "All fields are required.", success: null });
    }

    const decoded = jwt.verify(token, process.env.JWT_RESET_SECRET);
    if (decoded.purpose !== "reset") {
      return res.render("reset_password", { token, error: "Invalid token.", success: null });
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.render("reset_password", { token, error: "User not found.", success: null });
    }

    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.render("reset_password", { token: null, error: null, success: "Password changed. Go login." });
  } catch (err) {
    return res.render("reset_password", { token: req.body.token, error: "Invalid or expired token.", success: null });
  }
});











module.exports = router;
