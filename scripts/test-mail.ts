import sendEmail from "../src/lib/mailer";

(async () => {
  try {
    await sendEmail({
      to: ["devtest@example.com"],
      subject: "Local test email",
      text: "Hello from local test",
    });
    console.log("sendEmail() completed");
  } catch (e) {
    console.error("sendEmail() error:", e);
    process.exitCode = 1;
  }
})();
