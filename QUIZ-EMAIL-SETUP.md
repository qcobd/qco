# QCO Quiz Registration Confirmation Email — Setup

This integration sends one confirmation email when a student starts a published examination for the first time. It does not send an email for account creation, committee registration, or merely opening the public sample quiz.

## Current implementation
- Email is sent only after a new Firestore exam submission is successfully created.
- One email attempt is recorded per student per quiz in `quizRegistrationEmailLogs`.
- Reopening or refreshing the same quiz does not send another email.
- Exam access is not blocked if email delivery fails.
- Firebase Spark is retained; no Firebase Cloud Function or Blaze upgrade is required.
- The sender address is intended to be `official.qco.bd@gmail.com`.

## Required adult-managed EmailJS setup
EmailJS account eligibility and terms must be checked by an adult account manager. Do not create an account using a child/teen's details. The adult manager should:
1. Create or access the QCO EmailJS account and connect the official QCO Gmail mailbox.
2. Verify that the connected sender is `official.qco.bd@gmail.com`.
3. Create an email template with these variables:
   - `to_email` — recipient email; set the template's **To Email** field to `{{to_email}}`
   - `to_name`
   - `quiz_title`
   - `registration_id`
   - `registered_at`
   - `from_name`
   - `reply_to`
4. Copy the EmailJS Service ID, Template ID and Public Key into `quiz-email-config.js`.
5. Restrict allowed origins/domains in EmailJS to the official QCO GitHub Pages domain.

## Suggested template
Subject: `Quiz Registration Confirmed | QCO`

Body:

Hello {{to_name}},

Your registration for the following QCO examination has been received successfully.

Quiz: {{quiz_title}}
Registration ID: {{registration_id}}
Registration time: {{registered_at}}
Status: Registered

Thank you for participating in Quiz Competition Organization (QCO).

Regards,
Quiz Competition Organization (QCO)
official.qco.bd@gmail.com

## Publish and test
1. Publish the Firestore rules from `firestore.rules`.
2. Fill in `quiz-email-config.js` with the adult-managed EmailJS identifiers.
3. Publish the website and test with an authorized test student and a mailbox you control.
4. Confirm the email arrives and that `quizRegistrationEmailLogs/{uid}_{quizId}` records `sent`.
5. Test a second opening of the same quiz; it must not send another message.

The EmailJS public key is designed for browser use, but it is not a secret. Never put a Gmail password, OAuth refresh token, service-account key, or private key in this repository. Use the provider's domain restrictions and sending limits.
