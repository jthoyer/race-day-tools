# Privacy statement (draft)

> **Old draft. Do not publish it as it stands.** Saved from pull request 29 on 1 January 2027 (RD-040). The text below was written on 12 November 2026 and has not been updated. Known to be wrong today:
>
> - It says email is not built. It is built, and the PDF goes through Resend. The app runs on Cloudflare.
> - It says "We use no analytics". The app adds up anonymous daily counts of visits, steps and race cards ([analytics.md](analytics.md)).
> - It says nothing about the feedback form, which emails a message to the owner, with a reply address if the person gives one.
> - It does not mention the links to paid packs on Gumroad.
> - The race card and plan have changed since (no generated fluid or sodium figure).
>
> Nothing else in it has been checked against the code.

**Status:** draft, written 12 November 2026. It describes the email feature in spec criterion 28, which is **not built**. Do not publish it as `public/privacy.html` until the blanks in square brackets are filled in and the owner has read it. It must be true on the day the first email goes. This is not legal advice: check it against the Australian Privacy Act and the Spam Act 2003 before launch.

Facts the owner has decided: the address is used once (H1), sending the card does not create an account, and no printing from the phone. Everything in square brackets depends on D4 (which email service) and is not decided.

---

## Text for the page

### How we use your email

TRI Momentum can email you your race card as a PDF. You give us your email address for that. This page says what we send, what we keep, and what we don't.

### What we send

We send two things to our email service, [service name, country].

- **Your email address.**
- **Your race card.** The race name, date and distance, your pace targets and finish range, and your nutrition plan: carbs an hour, gel times and drinks. It also carries the "not medical advice" note.

The service sends you one email with the PDF. [Confirm where the service stores and handles data. If it is outside Australia, say so here and name the country.]

### The email we send you

You asked for it, so we send it. It comes from TRI Momentum, [sender name and address], and says who sent it.

It carries your race card and nothing else. It has no advert and no offer. If we ever want to send you anything more, we will ask you first, and you can say no.

### What we don't send

Anything that isn't on your race card stays on your phone. That includes your body weight, your fitness test results and your sweat rate.

We use no analytics. We set no cookies. We don't track you.

### What stays on your phone

Your plan stays in your phone's browser storage. It never left your phone before, and it still doesn't, apart from the card you ask us to send.

We don't save your email address on your phone. We use it once, to send your card. It goes when you leave the page.

### What we keep

[To confirm with the email service: what it keeps (the address, the message, a delivery record), where, and for how long.]

We keep no list of addresses. We don't use your address for anything else. We don't sell it or share it.

### No account

Adding your email doesn't create an account. We don't ask you to make one.

### Your choices

You don't need to give an email. Your plan works on your phone without one.

If our email service keeps a record of your address, you can ask us to delete it. Write to [contact address]. We will pass the request on and tell you when it is done.

### See or correct your information

You can ask what we hold about you, and ask us to correct it. Write to [contact address]. We will reply within [number] days.

Because we use your address once and don't save it, there may be little to show you. [Confirm with the email service what it holds, so this answer is true.]

### If you have a complaint

Write to us first, at [contact address]. We will reply within [number] days.

If you are not happy with our answer, you can complain to the Office of the Australian Information Commissioner (OAIC) at oaic.gov.au.

### Who we are

TRI Momentum, [legal name and contact].

### Changes

If this changes, we update this page and its date. Last updated: [date of launch].

---

## Notes for the owner

- **Added 12 November 2026:** the email section (consent, who sent it, no advert), a note on where the service handles data (APP 8), a way to see or correct your information (APPs 12 and 13) and a complaints route. These came from a check against general knowledge and secondary sources. The OAIC and ACMA pages themselves could not be read in the session, so confirm each point against them or with a lawyer.
- **Does the Privacy Act apply to you?** Businesses with annual turnover of A$3 million or less are generally exempt, with exceptions. Whether that still holds in 2026 is unconfirmed. The statement is written to be true either way. Decide whether to say "we follow the Australian Privacy Principles" in so many words. It would be a promise.
- **Spam Act:** the card email is something the person asked for. It stays outside "commercial" messages only while it has no promotion. Add a promotion and it needs consent, sender identification and an unsubscribe link, with the unsubscribe honoured within five working days (ACMA's figure; confirm).

- **Blanks:** service name and country, what it keeps and for how long, a contact address, legal name, launch date.
- **Wording to check:** "We keep no list of addresses" is true only if the service keeps nothing we can read back as a list. Confirm it before launch, or change the sentence.
- **If H2 (account creation, backlog RD-038) goes ahead,** the "No account" and "What we keep" sections change first.
- **Sign-up counting (Gate 1)** would be a second use of the address. It needs its own decision and a line here.
