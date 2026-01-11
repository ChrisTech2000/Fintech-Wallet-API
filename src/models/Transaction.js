const mongoose = require("mongoose");

const transactionSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ["FUND", "TRANSFER", "WITHDRAW"],
      required: true
    },
    amount: { type: Number, required: true },

    // For funding and withdrawing, only wallet is needed
    wallet: { type: mongoose.Schema.Types.ObjectId, ref: "Wallet" },

    // For transfer, we store fromWallet and toWallet
    fromWallet: { type: mongoose.Schema.Types.ObjectId, ref: "Wallet" },
    toWallet: { type: mongoose.Schema.Types.ObjectId, ref: "Wallet" },

    note: { type: String, default: "" }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Transaction", transactionSchema);
