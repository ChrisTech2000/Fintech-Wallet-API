const express = require("express");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;


const app = express();

// Tell Express we are using EJS templates
app.set("view engine", "ejs");
app.set("views", __dirname + "/views");

// Middleware to read form data and JSON
app.use(express.urlencoded({ extended: true })); // for EJS forms
app.use(express.json()); // for API and Postman

// Session setup (stores login in cookies)
app.use(
  session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,

    // store sessions in MongoDB (so sessions survive server restart)
    store: MongoStore.create({
      mongoUrl: process.env.MONGO_URI
    }),

    cookie: {
      httpOnly: true
    }
  })
);

// Routes
app.use("/", require("./routes/view.routes")); // EJS pages
app.use("/api/auth", require("./routes/auth.routes")); // API auth
app.use("/api/wallet", require("./routes/wallet.routes")); // API wallet

module.exports = app;
