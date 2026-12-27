# Cost per user (estimate)

## EduCRM: ₹98 / counsellor / month

At 30 seats: ₹39 for the platform and ₹59 for the mobile verification (OTP) codes the public form needs. Plus a one-time DLT registration of ₹6,962 per business. WhatsApp and phone calls are optional and listed separately below.

| Team size | Platform | OTP codes | ₹ per counsellor per month |
|---|---|---|---|
| 10 seats | 118 | 59 | 177 |
| **30 seats** | **39** | **59** | **98** |
| 100 seats | 12 | 59 | 71 |

**Basis:** one 1 GB, 1 vCPU server at $6/month ([DigitalOcean Basic list price](https://www.digitalocean.com/pricing/droplets), checked December 2026), ₹95.6 per $, +18% GST, plus ₹500 assumed for backups and domain.

**Load check:** on one CPU core of a test machine (not the priced server), 20 signed-in clients refreshing the queue every 5 seconds over 6,000 synthetic students had a 95th-percentile response of 16 ms and used about 103 MB of memory. With 24,000 students it was 45 ms and 125 MB. A manager's queue over all students took about 0.25 s and 0.9 s. The 100-seat figure assumes the same server and is not tested.

## Built-in browser voice and video calls: ₹0/minute

EduCRM's WebRTC calls go browser to browser, with no phone number and no per-minute carrier charge.

They have been tested on one network only. Calls over the internet need a STUN/TURN server, which is not set up, and relaying through TURN can add a cost not included here. Each side still needs its own internet connection.

## Required for the public form: mobile verification (OTP)

No SMS provider is connected yet. A live enquiry form needs one.

| Item | ₹ | Basis |
|---|---|---|
| **One-time setup:** DLT registration | 5,900 + 18% GST = 6,962 per business | Published estimate; confirm on the telecom DLT portal |
| SMS codes, per counsellor per month | 59 | **Assumption:** 200 new enquiries, one code each, at ₹0.25 (MSG91 5,000 pack) +18% GST |

For 30 counsellors the codes come to about ₹1,770 a month. Resent codes add to this.

## Optional Third-Party Telecom Usage (Pass-Through)

Paid to providers only if a team uses these channels. They are simulated in this prototype.

| Item | ₹ per seat per month | Basis |
|---|---|---|
| WhatsApp | 78 | 50 marketing at ₹0.8631 and 200 utility at ₹0.115, +18% GST |
| Traditional phone (PSTN) calls | 1,800 | **Assumption, not a quote:** 1,500 minutes at ₹0.60, two legs |

With both at these volumes, the 30-seat total is ₹1,917 per seat, or ₹1,976 with SMS codes. This excludes the one-time setup, other SMS, email, provider fees and staff time.

Optional AI drafting (not built): about ₹20 per seat.

Check all list prices and get telephony quotes before relying on these figures.
