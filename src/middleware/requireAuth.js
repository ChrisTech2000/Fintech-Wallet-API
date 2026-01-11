// This middleware checks if user is logged in (session exists)
function requireAuth(req, res, next) {
  if (!req.session || !req.session.userId) {
    // If request looks like API (Postman), return JSON
    if (req.originalUrl.startsWith("/api")) {
      return res.status(401).json({ success: false, message: "Unauthorized. Please login." });
    }

    // If request is from browser pages, redirect to login
    return res.redirect("/login");
  }

  next();
}

module.exports = requireAuth;
