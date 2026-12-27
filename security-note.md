# EduCRM security note

**Goal:** counsellors can reach students without being able to take their data away.

## Controls built
- **Office network:** data routes accept only listed IP addresses.
- **Office device:** an admin approves each browser. It signs every request with a private key the browser cannot export; old or repeated requests are refused.
- **People:** scrypt password hashes, HttpOnly cookie tied to the device, 30-minute server timeout (automatic refresh does not extend it), 10-minute screen lock, roles checked on the server.
- **Second sign-in step:** after the password, a 6-digit authenticator code (RFC 6238) that changes every 30 seconds. Outside demo mode a code works once, and five wrong codes block further tries for 10 minutes.
- **Parent numbers:** a number a student sends is stored encrypted and masked. A counsellor can mark it as a mother's, father's or guardian's after confirming the student allowed the call; this is logged. The parent's own consent is not recorded.
- **Chat links:** expire after 30 days (`CHAT_DAYS`). The student or a counsellor with access can close one sooner, which cancels every copy.
- **Floods:** before a code is sent, the browser must solve a small calculation (no third-party CAPTCHA, so no visitor data leaves). Codes are capped per number, per connection and across all visitors (`OTP_HOURLY`, default 100 an hour), and each student chat at 20 messages in 10 minutes.
- **Server files:** the data folder and database are readable only by the server's account. `DATA_KEY_FILE` reads the key from a file, and the server refuses one kept inside the app or data folder.
- **Minimum data:** first name and initial; masked number and email. Stored numbers are never sent to the browser.
- **Encryption:** numbers and emails use AES-256-GCM. The key is stored outside the database.
- **No bulk export:** refused for every role. Lists stop at 20 and profile views are limited to 20 a minute.
- **Message guard:** blocks outgoing numbers, emails and links. Incoming numbers are hidden and saved encrypted as extra contacts.
- **Traceability:** views (including alerts and the dashboard), refused access to another counsellor's student, logins, sends and blocks are logged in an HMAC hash chain that rejects edits and deletes. A small session tag shows the user and device on screen; it can be cropped out of a photo.
- **Browser calls:** voice and video go directly between the two browsers, with no phone number. Calls are logged; audio and video are not recorded.
- **Mobile check:** an enquiry needs a 6-digit code, valid for 5 minutes, with 5 tries, one use, and at most 3 codes per number in 10 minutes.
- **Urgent reports:** a message or note held by the guard, including unusual symbol formatting, is reported to the team lead and manager with the attempted text (stored encrypted; digits, common number words and emails are masked before it is shown).
- **Sign-in status light:** before sign-in, the page shows whether the visitor is on the office network and using an approved device. It gives two yes/no answers and grants no access.
- **Walk-in mode:** the session can only submit the visitor form until the staff password is entered.
- **Real WhatsApp (off unless configured):** the server sends the student's number and message to Meta. Incoming deliveries must be signed.
- **Consent:** required on the web form and walk-in screen; time and source are saved.
- **Walk-ins:** shuffled keypad, hidden digits, entered twice.

## Limits (not solved by this prototype)
- An automatic refresh that shows nothing new is not logged again.
- A number a student writes in an unusual way (for example "98765 and then 43210") can stay visible in their message.
- No SMS provider is connected. Demo mode shows the code on screen, so it verifies nothing there. A live public form stays closed until a provider is added.
- Browser calls can carry spoken numbers, which no filter checks. They are tested only on one network; calls over the internet need a STUN/TURN server.
- A screen can still be photographed, and details memorised or spoken.
- Malware on a signed-in computer can act as that counsellor until the session ends; the second step protects sign-in, not an open session.
- The first person to sign in with a password on an approved computer sets up that account's authenticator, so enrol staff in person.
- The browser calculation slows automated floods but does not prove a human. A determined attacker can use up the hourly code limit and delay real enquiries.
- A browser key is not hardware attestation. Malware or a user with full control of an office computer could misuse it.
- Someone who controls the server and the key can read the data.
- The message guard can be bypassed with creative wording.
- The hash chain cannot by itself detect removal of the newest entries after database tampering.
- Names and message text are not encrypted in the database.
- Sessions live in memory, so a restart signs everyone out.
- Demo mode switches off the network check and lets devices approve themselves.

## Office computers and server (to be done by the office, not by this code)
- Office computers are managed: staff have no administrator rights, updates and antivirus are on, and unknown software and USB storage are blocked.
- The admin revokes a lost, replaced or suspicious computer at once.
- The server runs under its own account with disk encryption; only named administrators can log in, with keys and a second factor; the key file is backed up apart from the database.

## Before real use
HTTPS, managed devices, key management (ideally a key service or hardware module), encrypted backups, retention and consent handling, and independent security testing. This is not a certification of DPDP compliance.

## Message guard: what it catches and what it cannot
Blocked: digits with spaces or symbols, digits from other scripts, English and Hindi number words, invisible characters, look-alike letters, emails (including part of one: a mail company, “at the rate”, or asking for a mail ID), links, social handles, and a number split across one counsellor's messages or notes to the same student within 24 hours, once the pieces reach the first 8 digits of a mobile number.
Not caught: pieces disguised as ordinary quantities ("room 9812"), since short numbers with such words are ignored so that normal replies go through; coded language ("the first letter of each word"), other languages' number words, short runs of Roman numerals, a number spread across different students' chats, or reading it aloud. A filter cannot stop every disguise. Blocked attempts are written to the audit log, and counsellors never see the stored number in the first place.
