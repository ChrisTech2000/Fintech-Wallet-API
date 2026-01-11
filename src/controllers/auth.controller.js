const bcrypt = require("bcryptjs");
const User = require("../models/User");

const jwt = require("jsonwebtoken");
const { sendEmail } = require("../utils/mailer");


// POST /api/auth/signup
async function signup(req, res) {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: "Name, email, and password are required." });
    }

    const existing = await User.findOne({ email: email.toLowerCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: "Email already exists." });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      passwordHash
    });


    const emailToken = jwt.sign(
      { userId: user._id, purpose: "verify" },
      process.env.JWT_EMAIL_SECRET,
      { expiresIn: "1h" }
    );

    const link = `${process.env.BASE_URL}/verify-email?token=${emailToken}`;
    console.log("VERIFY LINK:", link);

    await sendEmail(
      user.email,
      "Verify your email",
      `
         <p>Hello ${user.name},</p>
         <p>Please verify your email by clicking the link below:</p>
         <p><a href="${link}">Verify Email</a></p>
         <p>If the button is not clickable, copy and paste this link:</p>
         <p>${link}</p>
         <p>This link expires in 1 hour.</p>
      `
    );

    return res.status(201).json({
      success: true,
      message: "Signup successful. Please check your email to verify your account.",
      user: { id: user._id, name: user.name, email: user.email }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
}

// POST /api/auth/login
async function login(req, res) {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: "Email and password are required." });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }

    if (!user.isEmailVerified){
        return res.status(403).json({
            success: false,
            message: "Please Verify your email before logging in."
        });
    }

    // Save userId in session
    req.session.userId = user._id;

    return res.json({
      success: true,
      message: "Login successful.",
      user: { id: user._id, name: user.name, email: user.email }
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
}

// POST /api/auth/logout
async function logout(req, res) {
  req.session.destroy(() => {
    res.json({ success: true, message: "Logged out." });
  });
}



async function verifyEmail(req, res) {
  try {
    const token = req.query.token;
    if (!token) {
      return res.status(400).json({ success: false, message: "Token is required." });
    }

    const decoded = jwt.verify(token, process.env.JWT_EMAIL_SECRET);

    if (decoded.purpose !== "verify") {
      return res.status(400).json({ success: false, message: "Invalid token purpose." });
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    user.isEmailVerified = true;
    await user.save();

    return res.json({ success: true, message: "Email verified successfully." });
  } catch (err) {
    return res.status(400).json({ success: false, message: "Invalid or expired token." });
  }
}


async function forgotPassword(req, res) {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: "Email is required." });
    }

    const user = await User.findOne({ email: email.toLowerCase() });

    // For security, we return same message whether user exists or not
    if (!user) {
      return res.json({ success: true, message: "If that email exists, a reset link has been sent." });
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

    return res.json({ success: true, message: "If that email exists, a reset link has been sent." });
  } catch (err) {
    return res.status(500).json({ success: false, message: "Server error.", error: err.message });
  }
}



async function resetPassword(req, res) {
  try {
    const { token, newPassword } = req.body;

    if (!token || !newPassword) {
      return res.status(400).json({ success: false, message: "token and newPassword are required." });
    }

    const decoded = jwt.verify(token, process.env.JWT_RESET_SECRET);

    if (decoded.purpose !== "reset") {
      return res.status(400).json({ success: false, message: "Invalid token purpose." });
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found." });
    }

    const bcrypt = require("bcryptjs");
    user.passwordHash = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.json({ success: true, message: "Password reset successful. You can now login." });
  } catch (err) {
    return res.status(400).json({ success: false, message: "Invalid or expired token." });
  }
}



module.exports = { signup, login, logout, verifyEmail, forgotPassword, resetPassword};
