window.KOSHIFY_SESSIONS = window.KOSHIFY_SESSIONS || {};

window.KOSHIFY_SESSIONS[3] = {
  id: 3,
  unit: 1,
  classLevel: 6,
  title: 'Reading a Simple Passbook',
  subtitle: 'Track Every Rupee',
  duration: '15 min',
  icon: 'passbook',
  phases: {
    story: {
      heading: 'Reading a Passbook — Animated Demo',
      duration: '0:00 – 4:00',
      scenes: [
        {
          title: 'Your Money Diary',
          text: 'A passbook is a simple notebook printed by the bank that lists every single rupee moving into and out of your account.',
          noteImg: 'Assets/Notes/100.webp',
          chip: '5 Columns: Date · Details · In · Out · Balance',
          tone: 'gold'
        },
        {
          title: 'Like a Video Game Health Bar',
          text: 'Think of your Balance like a health bar: deposits push it UP (+), and spending brings it DOWN (−).',
          hpPct: 75,
          chip: 'Balance Health Bar: 75%',
          tone: 'gold'
        },
        {
          title: 'Step 1: Opening Savings (+₹300)',
          text: 'On 01 Jun, you deposit ₹300. Because it is added to your savings, it goes in the Money In (+) column. Balance: ₹300.',
          noteImg: 'Assets/Notes/200.avif',
          hpPct: 60,
          chip: '01 Jun · Money In: +₹300 · Balance: ₹300',
          tone: 'gold'
        },
        {
          title: 'Step 2: Birthday Gift (+₹200)',
          text: 'On 04 Jun, you deposit a ₹200 birthday gift. Your running total climbs: ₹300 + ₹200 = ₹500.',
          noteImg: 'Assets/Notes/200.avif',
          hpPct: 100,
          chip: '04 Jun · Money In: +₹200 · Balance: ₹500',
          tone: 'gold'
        },
        {
          title: 'Step 3: Notebook & Pen (−₹50)',
          text: 'On 07 Jun, you spend ₹50 on stationery. It goes in Money Out (−). Running total drops: ₹500 − ₹50 = ₹450.',
          noteImg: 'Assets/Notes/50.avif',
          hpPct: 90,
          chip: '07 Jun · Money Out: −₹50 · Balance: ₹450',
          tone: 'danger'
        }
      ],
      rows: [
        { date: '01 Jun', details: 'Opening Savings', moneyIn: 300, moneyOut: null, balance: 300 },
        { date: '04 Jun', details: 'Birthday Gift', moneyIn: 200, moneyOut: null, balance: 500 },
        { date: '07 Jun', details: 'Notebook & Pen', moneyIn: null, moneyOut: 50, balance: 450 }
      ]
    },
    activity: {
      type: 'passbook-detective',
      heading: 'Passbook Detective',
      duration: '4:00 – 11:00',
      instruction: 'Follow the running total and tap the missing final balance.',
      rows: [
        { date: '10 Jun', details: 'Pocket Money', moneyIn: 400, moneyOut: null, balance: 400 },
        { date: '12 Jun', details: 'Science Fair Prize', moneyIn: 200, moneyOut: null, balance: 600 },
        { date: '15 Jun', details: 'Color Pencils', moneyIn: null, moneyOut: 150, balance: 450 },
        { date: '18 Jun', details: 'Lunch Treat', moneyIn: null, moneyOut: 50, balance: null }
      ],
      correctBalance: 400,
      options: [350, 400, 450, 500]
    },
    quiz: {
      heading: 'Quick Check',
      duration: '11:00 – 15:00',
      questions: [
        {
          q: 'In a simple passbook, what does "Money In" mean?',
          options: [
            'Money added to your savings',
            'Money spent at a shop'
          ],
          correct: 0,
          explain: '"Money In (+)" records every deposit added to your account.'
        },
        {
          q: 'What does "Money Out" mean?',
          options: [
            'Money withdrawn or spent',
            'A free gift'
          ],
          correct: 0,
          explain: '"Money Out (−)" records money leaving your account.'
        },
        {
          q: 'Start with ₹400, add ₹100, spend ₹50. What is the Balance Left?',
          options: [
            '₹450',
            '₹350'
          ],
          correct: 0,
          explain: '₹400 + ₹100 − ₹50 = ₹450.'
        }
      ]
    }
  }
};
