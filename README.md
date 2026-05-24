# AI Pulse for PMs 📬

**A weekly newsletter built for Product Managers who want to actually understand AI — not just hear about it.**

Every week, AI Pulse cuts through the noise and delivers what matters to PMs in plain English. No hype. No fluff. Just the updates that affect your work, with real examples of how to use them.

---

## What's in each issue?

- **Curated AI news** — filtered for relevance to product work, so you're not drowning in tech headlines
- **PM use cases** — concrete examples of how each update applies to your daily workflow
- **Deep dive links** — for when you want to go further on a topic

---

## What this project includes

- A clean, mobile-friendly landing page with a hero section, feature highlights, and a sample issue preview
- An email signup form so readers can subscribe
- A working backend that stores subscriber emails
- A sample newsletter preview so people know what they're signing up for

---

## Getting started

You'll need [Node.js](https://nodejs.org/) (version 18 or higher) installed on your computer. If you're not sure whether you have it, open your terminal and type `node -v`.

**1. Download the project**

```bash
git clone https://github.com/your-username/ai-pulse-for-pms.git
cd ai-pulse-for-pms
```

**2. Install dependencies**

```bash
npm install
```

**3. Start the local server**

```bash
npm run dev
```

Open your browser and go to `http://localhost:5173` — you should see the landing page.

---

## Setting up email storage

This project uses [Supabase](https://supabase.com) to store subscriber emails. Supabase is free to get started and takes about 10 minutes to set up.

**Step 1 — Create a Supabase project**

Head to [supabase.com](https://supabase.com), create a free account, and start a new project.

**Step 2 — Create the subscribers table**

In your Supabase dashboard, open the SQL editor and paste this:

```sql
CREATE TABLE subscribers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  subscribed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_active BOOLEAN DEFAULT TRUE
);

ALTER TABLE subscribers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anonymous inserts" ON subscribers
FOR INSERT TO anon WITH CHECK (true);
```

**Step 3 — Connect it to the project**

Create a file called `.env` in the root of the project folder and add your Supabase credentials (find these under Settings → API in your Supabase dashboard):

```
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key
```

> ⚠️ Never share or commit this file. It's already in `.gitignore` so it won't be accidentally uploaded to GitHub.

---

## Sending the weekly newsletter

This project collects subscribers — but to actually send emails, you'll need a separate tool. Here are three good options:

| Option | Best for | Notes |
|--------|----------|-------|
| **[Resend](https://resend.com)** | Developers | Clean API, supports React templates |
| **[Mailchimp](https://mailchimp.com)** | Non-technical users | Export subscribers from Supabase as CSV, import into Mailchimp |
| **[Buttondown](https://buttondown.email)** | Writers | Markdown-first, simple, can sync with Supabase via Zapier |

---

## Customising the site

**Change the sample issue content**
Edit `src/components/SampleIssue.jsx` and swap in content from your latest issue.

**Change the accent color**
Open `tailwind.config.js` and update this line:
```js
accent: '#4F6BED', // Replace with your preferred hex color
```

**Update the subscriber count**
In `src/components/Hero.jsx`, find the line that reads *"Join 1,000+ product managers..."* and update the number as your list grows.

---

## Publishing the site

**Deploy to Vercel (recommended)**

```bash
npm install -g vercel
vercel
```

Then add your environment variables in the Vercel dashboard under Settings → Environment Variables.

**Deploy to Netlify**

```bash
npm run build
```

Drag and drop the `/dist` folder into [Netlify's dashboard](https://netlify.com), or connect your GitHub repo for automatic deploys whenever you push changes.

---

## What's coming next

- [ ] Confirmation email when someone subscribes
- [ ] Public archive of past issues
- [ ] Individual issue pages with SEO metadata
- [ ] Referral mechanic ("Share with a PM friend")
- [ ] Admin dashboard to view subscriber count
- [ ] RSS feed

---

## Want to contribute?

Contributions are welcome! Here's the quick version:

1. Fork the repo
2. Create a branch: `git checkout -b feature/your-feature`
3. Make your changes and commit: `git commit -m 'Add your feature'`
4. Push and open a Pull Request

---

## Get in touch

Have feedback, a collab idea, or just want to say hi?

- 🐦 Twitter/X: [@yourhandle](https://twitter.com/yourhandle)
- 📧 Email: [hello@aipulseforpms.com](mailto:hello@aipulseforpms.com)
- 🌐 Website: [aipulseforpms.com](https://aipulseforpms.com)

---

Built for PMs, by a PM. No spam. Unsubscribe anytime.
