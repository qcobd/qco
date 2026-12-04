// QCO Quiz Registration Confirmation Email
// Configure these values from an adult-managed EmailJS account before enabling email.
const EMAILJS_CONFIG = {
  serviceId: "YOUR_EMAILJS_SERVICE_ID",
  templateId: "YOUR_EMAILJS_TEMPLATE_ID",
  publicKey: "YOUR_EMAILJS_PUBLIC_KEY"
};

const EMAILJS_SEND_URL = "https://api.emailjs.com/api/v1.0/email/send";
const OFFICIAL_EMAIL = "official.qco.bd@gmail.com";

export function isQcoEmailConfigured() {
  return Object.values(EMAILJS_CONFIG).every(
    value => typeof value === "string" && value.trim() && !value.startsWith("YOUR_")
  );
}

export async function sendQuizRegistrationConfirmation({ email, name, studentId, quizTitle, quizId }) {
  if (!isQcoEmailConfigured()) {
    return { sent: false, skipped: true, reason: "EmailJS is not configured." };
  }

  if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
    throw new Error("A valid student email address is required.");
  }

  const templateParams = {
    to_email: email,
    to_name: name || "QCO Student",
    student_id: studentId || "Not assigned",
    quiz_title: quizTitle || "QCO Quiz",
    quiz_id: quizId,
    registration_date: new Date().toLocaleString("en-BD", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Dhaka"
    }),
    reply_to: OFFICIAL_EMAIL,
    qco_official_email: OFFICIAL_EMAIL
  };

  const response = await fetch(EMAILJS_SEND_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      service_id: EMAILJS_CONFIG.serviceId,
      template_id: EMAILJS_CONFIG.templateId,
      user_id: EMAILJS_CONFIG.publicKey,
      template_params: templateParams
    })
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error("EmailJS rejected the confirmation email (" + response.status + "). " + detail.slice(0, 240));
  }

  return { sent: true, skipped: false };
}
