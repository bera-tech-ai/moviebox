// Plan catalogue — single source of truth for pricing and daily limits.
const PLANS = {
  demo:     { id: "demo",     name: "Demo",     price: 0,    dailyLimit: 100,   blurb: "Free forever — test every endpoint" },
  personal: { id: "personal", name: "Personal", price: 300,  dailyLimit: 3000,  blurb: "For one bot or app" },
  pro:      { id: "pro",      name: "Pro",      price: 800,  dailyLimit: 15000, blurb: "For busy bots and small apps" },
  reseller: { id: "reseller", name: "Reseller", price: 2000, dailyLimit: 60000, blurb: "Serve your own users" },
};
const PLAN_DAYS = 30;
module.exports = { PLANS, PLAN_DAYS };
