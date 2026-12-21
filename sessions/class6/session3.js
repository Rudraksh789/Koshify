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
      heading: 'Reading a Simple Passbook',
      duration: '1:30',
      ctaLabel: 'Start Activity',
      scenes: [
        {
          id: 's3-1',
          time: '0:00 – 0:20',
          durationMs: 20000,
          title: 'Passbook → Digital Ledger',
          caption: 'A passbook is like a scoreboard for your savings—it records every rupee entering and leaving your account.'
        },
        {
          id: 's3-2',
          time: '0:20 – 0:45',
          durationMs: 25000,
          title: 'Money In (+₹100)',
          caption: "Any deposit or gift added to your account is recorded under 'Money In' and increases your Balance Left."
        },
        {
          id: 's3-3',
          time: '0:45 – 1:10',
          durationMs: 25000,
          title: 'Money Out (−₹50)',
          caption: "Whenever you withdraw or spend money, it appears under 'Money Out' and subtracts from your balance."
        },
        {
          id: 's3-4',
          time: '1:10 – 1:30',
          durationMs: 20000,
          title: 'Solve Row 4 Balance',
          caption: 'Tap the right balance chip for Art Supplies (−₹100) before moving to the class activity.'
        }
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
