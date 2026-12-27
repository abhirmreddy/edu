# EduCRM

An admissions CRM where counsellors contact students without the app ever showing them a full phone number.

## Run it
Needs Node.js 22.13 or newer. No packages to install.

    npm run demo          # demo mode, http://localhost:3000
    npm test              # security checks against a server with demo mode off

| User | Role |
|---|---|
| amit, neha, ravi | Counsellor |
| lead | Team lead (north team) |
| manager | Manager |
| admin | Approves office devices |

Test password: `demo-pass-2026`. Synthetic data is created on first start (`seed.js`). Delete `data/` to reset.

Signing in takes a password and then a 6-digit code. Demo mode fills the code in. Outside demo mode the first sign-in shows a setup key for an authenticator app. To reset someone's authenticator:

    node -e "new (require('node:sqlite').DatabaseSync)('data/educrm.db').prepare('UPDATE users SET totp_enc=NULL, totp_on=0 WHERE username=?').run('amit')"

## Two pages, one server
| Page | For | Access |
|---|---|---|
| `/` | Company staff | Office network and approved device |
| `/apply` | Students | Public; only their own chat |

To use a phone on the same Wi-Fi as the student: open `http://<laptop IP>:3000/apply`.

## Simulated student phone (demo mode only)
`/phone` stands in for the student's WhatsApp, SMS and email. Send an enquiry at `/apply`, then open `/phone` in the same browser. Nothing is sent outside the app.

Outside demo mode both `DATA_KEY` and `DEMO_PASSWORD` are required.

## Walk-in mode
Start it before handing the screen to a visitor. Leaving needs the staff password.

## Show the office-network block for real
In demo mode "outside the office" is only simulated. To show the real check, run a second copy with demo mode off, with its own data folder:

    PORT=3001 DATA_DIR=./data-live DATA_KEY=<any long text> DEMO_PASSWORD=<password> node server.js

With `OFFICE_IPS` unset, only this computer counts as the office. Open `http://<laptop IP>:3001` on a phone on the same Wi-Fi: both sign-in checks fail.

## Real WhatsApp (optional, Meta test number)
1. Create an app at developers.facebook.com, add WhatsApp, and add your phone as a recipient.
2. Start an HTTPS tunnel or host for this server.
3. Start with demo mode off:

       TRUST_PROXY=1 DATA_KEY=... DEMO_PASSWORD=... WA_TOKEN=... WA_PHONE_ID=... WA_APP_SECRET=... WA_VERIFY_TOKEN=<long text> node server.js

4. In Meta's settings set the callback URL to `https://<your address>/api/whatsapp`, enter the same verify token and subscribe to `messages`.
5. Add yourself as a student with the walk-in screen (the public form is closed outside demo mode).
6. Message the test number from your phone, then reply from the CRM. A message from a number that is not on file creates a new lead and allocates it, with no consent recorded.

Keep `TRUST_PROXY=1` behind a tunnel, or outside visitors look like they are in the office.

## Put it online (demo)
Use any Node host that gives HTTPS (device keys need HTTPS outside localhost).
Start command `npm run demo`; set `TRUST_PROXY=1` and `DATA_KEY=<long random text>`.

## Production mode
Keep the key in a file outside the app folder, readable only by the server's account, and set `DATA_KEY_FILE=/path/to/key` in place of `DATA_KEY`.

    OFFICE_IPS=<office public IP> DATA_KEY=<secret> DEMO_PASSWORD=<strong password> node server.js
Set `TRUST_PROXY=1` only behind one trusted reverse proxy. A new device shows its ID; approve the first admin device directly:

    node -e "new (require('node:sqlite').DatabaseSync)('data/educrm.db').prepare('UPDATE devices SET approved=1 WHERE id=?').run('DEVICE_ID')"

This version is a prototype: it seeds demo users and students on an empty database. Remove that before real use.

In demo mode, the security test page is in the menu (`/#break`).

## Real and simulated
| Real | Simulated |
|---|---|
| Access checks, masking, encryption, logs, message guard | Phone calls to a mobile number |
| Browser voice and video calls (same network) | |
| Enquiry form, web chat, walk-in keypad, allocation, pipeline | WhatsApp, SMS, email delivery |

In **demo mode** the office network is simulated and anyone can approve their own device. Never use it with real data.

See the [security note](security-note.md) and [cost per seat](cost-per-seat.md).

## Counsellor workflow
- Work queue: Reply now, Follow-ups due, New and All, counted over every student in your scope, with search by the name shown.
- One workspace per student: timeline, reply box, next step, call outcome, follow-up and stage.
- Call outcomes (connected, no answer, call back) with a short note. Notes pass the same message guard as replies.
- A due follow-up moves to the top of the queue.
- A blocked message or note shows the reason beside the box.

## Mobile number check (OTP)
The enquiry form needs a 6-digit code before it is accepted. The code lasts 5 minutes, allows 5 tries, works once, and a number gets at most 3 codes in 10 minutes. No SMS provider is connected: demo mode shows the code on screen. `SHOW_OTP=1` is for tests only, and the server will not start with it when `OFFICE_IPS` is set outside demo mode. Outside demo mode the public form refuses enquiries until a provider is added.

## Architecture

```mermaid
flowchart LR
  S[Student: enquiry form and web chat] --> GW
  C[Office browser: approved device key] --> N{Office network?}
  N -->|yes| D{Signed by approved device?}
  D -->|yes| R{Login and role}
  R --> CRM[CRM: allocation, pipeline, next action]
  R --> G[Message guard] --> GW
  W[Walk-in keypad] --> CRM
  P[Call, video, WhatsApp, SMS, email: simulated providers] <--> GW[One gateway: ingest]
  GW --> DB[(SQLite: numbers encrypted)]
  CRM --> DB
  R --> L[(Hash-chained access log)]
  K[Encryption key: kept outside the database] -.-> CRM
```

One Node process serves the screens and the API. The browser never connects to the database.

## Files
| File | What it holds |
|---|---|
| `server.js` | API, database, pages, logo, message guard, WhatsApp connection |
| `client.js` | Staff, student, simulated phone and call screens |
| `style.css` | Styles and embedded fonts |
| `seed.js` | Synthetic data |
| `test.js` | Security checks |
