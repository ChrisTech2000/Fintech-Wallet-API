require("dotenv").config();

const { sendEmail } = require("./mailer");

(async () => {
  await sendEmail(
    process.env.EMAIL_USER,
    "Test Email",
    "<p>If you got this, nodemailer is working.</p>"
  );

  console.log("Test email sent");
})();
