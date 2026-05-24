📖 About
AI Pulse for PMs is a weekly AI newsletter landing page and subscription platform designed specifically for Product Managers. Every week, it cuts through the AI noise and delivers what actually matters to PMs — in plain English.
Each issue includes:

🗞️ Curated AI news & updates — filtered for relevance to product work
⚡ PM use cases — concrete examples of how each update applies to your daily workflow
🔗 Deep dive links — original articles, blogs, and sources for those who want to go further


✨ Features

Landing page with hero, feature highlights, and sample issue preview
Email subscription form with success state feedback
Sample newsletter preview — shows readers exactly what to expect
Responsive design — works on mobile, tablet, and desktop
Email capture backend — stores subscriber emails (via Supabase / Resend / Mailchimp)
Minimal, clean aesthetic — Notion-inspired, white space-heavy, typography-first


🛠️ Tech Stack
LayerTechnologyFrontendReact + ViteStylingTailwind CSSEmail BackendSupabase (or Resend / Mailchimp)DeploymentLovable / Vercel / NetlifyFontsInter / Geist

Note: This project was scaffolded using Lovable. The tech stack above reflects Lovable's default output. Adjust based on your actual generated output.


🚀 Getting Started
Prerequisites

Node.js v18+
npm or yarn
A Supabase account (for email storage) — or swap with your preferred backend

Installation
bash# Clone the repository
git clone https://github.com/your-username/ai-pulse-for-pms.git

# Navigate into the project
cd ai-pulse-for-pms

# Install dependencies
npm install

# Start the development server
npm run dev
The app will be running at http://localhost:5173.

⚙️ Configuration
Create a .env file in the root directory and add the following environment variables:
env# Supabase (for email storage)
VITE_SUPABASE_URL=your_supabase_project_url
VITE_SUPABASE_ANON_KEY=your_supabase_anon_key

# Optional: Resend (for sending emails)
RESEND_API_KEY=your_resend_api_key

# Optional: Mailchimp
MAILCHIMP_API_KEY=your_mailchimp_api_key
MAILCHIMP_AUDIENCE_ID=your_audience_id

⚠️ Never commit your .env file. It is already included in .gitignore.


📁 Project Structure
ai-pulse-for-pms/
├── public/                  # Static assets
├── src/
│   ├── components/
│   │   ├── Hero.jsx         # Hero section with email form
│   │   ├── Features.jsx     # "What You Get" 3-card section
│   │   ├── SampleIssue.jsx  # Newsletter preview cards
│   │   ├── Subscribe.jsx    # Bottom CTA section
│   │   └── Footer.jsx       # Footer with links
│   ├── lib/
│   │   └── supabase.js      # Supabase client setup
│   ├── App.jsx              # Main app entry
│   └── main.jsx             # React DOM render
├── .env                     # Environment variables (not committed)
├── .env.example             # Example env file (safe to commit)
├── index.html
├── tailwind.config.js
├── vite.config.js
└── README.md

🗄️ Database Setup (Supabase)

Create a new project at supabase.com
Run the following SQL in the Supabase SQL editor to create the subscribers table:

sqlCREATE TABLE subscribers (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  subscribed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  is_active BOOLEAN DEFAULT TRUE
);

Enable Row Level Security (RLS) and add an insert policy for anonymous users:

sqlALTER TABLE subscribers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Allow anonymous inserts"
ON subscribers FOR INSERT
TO anon
WITH CHECK (true);

Copy your project URL and anon key from Settings → API into your .env file.


📬 Sending the Weekly Newsletter
This repo handles subscriber capture. For actually sending the weekly newsletter, here are the recommended options:
Option A — Resend (Recommended)

Sign up at resend.com
Connect your domain
Use Resend's API or dashboard to send to your Supabase subscriber list
Great for developers; clean React Email templates supported

Option B — Mailchimp

Export subscribers from Supabase as CSV
Import into a Mailchimp audience
Use Mailchimp's campaign builder for weekly sends

Option C — Buttondown

Simple, markdown-first newsletter tool
Can connect via Zapier to Supabase for automatic subscriber sync


🧩 Customisation Guide
Updating the Sample Issue Preview
Edit src/components/SampleIssue.jsx and update the mock newsletter cards with real content from your latest issue.
Changing the Accent Color
In tailwind.config.js, update the accent color token:
jstheme: {
  extend: {
    colors: {
      accent: '#4F6BED', // Change this to your preferred accent color
    }
  }
}
Updating Social Proof Numbers
In src/components/Hero.jsx, find and update the subscriber count line:
jsx<p>Join 1,000+ product managers staying ahead of AI</p>
Adding Past Issues
Create a /issues route and link to individual issue pages (or link out to your email platform's public archive — Resend, Mailchimp, and Buttondown all support public archives).

🚢 Deployment
Deploy to Vercel
bashnpm install -g vercel
vercel
Add your environment variables in the Vercel dashboard under Settings → Environment Variables.
Deploy to Netlify
bashnpm run build
# Drag and drop the /dist folder into Netlify's dashboard
Or connect your GitHub repo to Netlify for automatic deployments on push.

🗺️ Roadmap

 Landing page v1 (hero, features, sample issue, subscribe CTA)
 Supabase email capture
 Confirmation email on subscribe
 Public issues archive (/issues)
 Individual issue pages with SEO metadata
 Referral / share mechanic ("Share with a PM friend")
 Admin dashboard to view subscriber count
 RSS feed for issues


🤝 Contributing
Contributions, issues, and feature requests are welcome. Feel free to open an issue or submit a pull request.

Fork the repo
Create your feature branch: git checkout -b feature/your-feature
Commit your changes: git commit -m 'Add your feature'
Push to the branch: git push origin feature/your-feature
Open a Pull Request


📄 License
This project is licensed under the MIT License. See the LICENSE file for details.

💬 Contact
Have feedback or want to collaborate? Reach out:

🐦 Twitter/X: @yourhandle
📧 Email: hello@aipulseforpms.com
🌐 Website: aipulseforpms.com


Built for PMs, by a PM. No spam. Unsubscribe anytime.
