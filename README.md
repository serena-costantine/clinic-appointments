# Clinic Appointments

A website where clinic staff manage accounts (clients), doctors, users and appointments.

- **Website:** React and Tailwind
- **Server:** Node.js and Express
- **Database:** PostgreSQL

## Start it

You need [Node.js](https://nodejs.org) 22.12 or newer, and PostgreSQL 13 or newer running.

Only the first time, open a terminal in this folder and run:

```
npm install
npm run build
npm run setup
```

The setup asks for your PostgreSQL password, creates the database and creates your admin login.

Then, every time:

```
npm start
```

Open http://localhost:4000. Press Ctrl+C in the terminal to stop the app.

After changing the website code, run `npm run build` again before `npm start`. While working on the code, use
`npm run dev` and open http://localhost:5173, where changes show up right away.

## Delete the test data

Run `npm run clear`. It shows what will be deleted and asks first. Users are kept.

## Who can do what

| Object | Regular User | System Admin |
| --- | --- | --- |
| Accounts | create, read, edit, delete | create, read, edit, delete |
| Appointments | create, read, edit, delete | create, read, edit, delete |
| Doctors | read | create, read, edit, delete |
| Users | read | create, read, edit, delete |

An admin types the first password of a new user on the user form, and can change it there later.

The server checks this on every request. An account or doctor with appointments, or a user with history, is made
inactive instead of deleted.

## Appointment rules

- Between 8:00 AM and 6:00 PM, and not in the past
- No overlap for the doctor
- No overlap for the account, even with another doctor
- The account and the doctor must be active

The rules apply to new and edited appointments. PostgreSQL also refuses overlaps by itself, so two people saving at the
same moment can't double-book. Back-to-back appointments are fine, and a cancelled appointment frees its time.

## Emails

The client and the doctor get an email when an appointment is booked, changed or cancelled. Someone who
forgets their password can get a link by email from the login page.

At first, nothing is really sent. Emails are saved as pages in `server/sent-emails`, so you can open them in a browser.
To send real emails, fill in the SMTP lines in `server/.env` and start the app again:

```
SMTP_HOST=smtp.example.com
SMTP_PORT=587
SMTP_USER=your-user
SMTP_PASSWORD='your-password'
MAIL_FROM=clinic@example.com
```

A failed email is tried up to 5 times. Each appointment page shows its emails and whether they were sent.

## Tests

```
npm test
```

The tests use a separate database called `clinic_test`, which is emptied every time. Your real data is not touched.

## Folders

```
client/   the website
server/   the API, the emails and the database files (server/migrations)
shared/   lists used by both, such as specialties and statuses
```

## Before putting it online

- Use HTTPS and set `APP_URL` to the real address, so the login cookie is sent only over HTTPS.
- Give the app its own PostgreSQL user instead of `postgres`.
- Back up the database. It holds medical information, so check the privacy rules that apply to you.
- If it runs behind a proxy, set Express `trust proxy`, so the login limit sees the real visitor address.

Never upload `server/.env`. It holds your passwords, and `.gitignore` already leaves it out.
