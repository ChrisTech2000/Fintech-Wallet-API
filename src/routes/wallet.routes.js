const router = require("express").Router();
const requireAuth = require("../middleware/requireAuth");
const walletController = require("../controllers/wallet.controller");

// All wallet routes require login
router.post("/create", requireAuth, walletController.createWallet);
router.get("/balance", requireAuth, walletController.getBalance);
router.post("/fund", requireAuth, walletController.fundWallet);
router.post("/transfer", requireAuth, walletController.transfer);
router.post("/withdraw", requireAuth, walletController.withdraw);
router.get("/transactions", requireAuth, walletController.transactionHistory);

module.exports = router;
