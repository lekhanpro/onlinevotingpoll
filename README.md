# 🗳️ Online Voting System

A simple online voting demo that simulates an Electronic Voting Machine (EVM). Built with Node.js, Express, and vanilla JavaScript.

> **Demo only.** Anyone who types a Voter ID can vote with it, so do not use this for a real election. The voters and candidates are sample data.

Live demo: https://onlinevotingpoll.vercel.app

## ✨ Features

- **Voter Login** - Voters enter a unique Voter ID
- **One-Vote Constraint** - System prevents duplicate voting
- **EVM-Style Ballot** - Clean layout with candidates and vote buttons
- **Confirmation Modal** - Voters confirm before casting vote
- **Vote Recording** - Votes saved to a JSON file locally, or kept in memory on Vercel
- **Live Results** - Vote count dashboard that refreshes every 10 seconds
- **Responsive Design** - Works on desktop and mobile

## 🚀 Deploy to Vercel

### One-Click Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/lekhanpro/onlinevotingpoll)

### Manual Deploy

1. **Install Vercel CLI**
   ```bash
   npm install -g vercel
   ```

2. **Login to Vercel**
   ```bash
   vercel login
   ```

3. **Deploy**
   ```bash
   cd onlinevotingpoll
   vercel
   ```

4. **Follow the prompts** and your app will be live!

## 💻 Run Locally

Needs Node.js 22 or newer.

```bash
git clone https://github.com/lekhanpro/onlinevotingpoll.git
cd onlinevotingpoll
npm install
npm start
```

Then open http://localhost:3000. Set the `PORT` environment variable to use another port.

Votes are saved in `data/local-votes.json`, which git ignores. Stop the server and delete that file to start a new election.

## ✅ Run the Tests

```bash
npm test
```

The tests cover the API, the scripts on each page, and the routes in `vercel.json`.

## 🧪 Test Voter IDs

Use any ID from `VOTER001` to `VOTER030`. Each one can vote once per election. The full list is in `data/voters.json`.

## 📁 Project Structure

```
onlinevotingpoll/
├── api/
│   └── index.js           # Vercel function that serves every /api route
├── lib/
│   ├── api.js             # API routes, shared by Vercel and the local server
│   └── store.js           # Voters, candidates and the one-vote rule
├── public/                 # Static files
│   ├── index.html         # Login page
│   ├── ballot.html        # Voting interface
│   ├── thankyou.html      # Success page
│   ├── results.html       # Results dashboard
│   ├── style.css          # All styling
│   └── app.js             # Client-side logic
├── data/                   # Starting data for a new election
│   ├── voters.json
│   └── candidates.json
├── test/                   # Tests (node --test)
├── server.js              # Express server (local dev)
├── vercel.json            # Vercel configuration
├── package.json
└── README.md
```

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/login` | Authenticate voter |
| `GET` | `/api/candidates` | Get candidates list |
| `POST` | `/api/vote` | Cast a vote |
| `GET` | `/api/results` | Get live results |
| `GET` | `/api/check-voted?voterId=X` | Check vote status |

## ⚠️ Important Notes

> **Note:** On Vercel the votes are kept in the memory of one function instance. They reset whenever Vercel starts a new instance, and two instances running at the same time count separately. For real use you would need to:
> - Use a real database
> - Implement proper authentication
> - Add rate limiting

## 🎨 Design

- **Color Scheme**: Official blue (#1a237e) and white
- **Style**: EVM (Electronic Voting Machine) inspired
- **Party Symbols**: 🍎 🔦 🚲 ✋

## 📄 License

MIT License - Feel free to use and modify!

---

Made with ❤️ for Democracy
