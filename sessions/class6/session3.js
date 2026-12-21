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
      heading: 'Passbook Demo',
      duration: '0:00 – 4:00',
      noteImg: 'Assets/Notes/100.webp',
      rows: [
        { date: '01 Jun', details: 'Opening Savings', moneyIn: 300, moneyOut: null, balance: 300 },
        { date: '04 Jun', details: 'Birthday Gift', moneyIn: 200, moneyOut: null, balance: 500 },
        { date: '07 Jun', details: 'Notebook & Pen', moneyIn: null, moneyOut: 50, balance: 450 }
      ],
      analogy: 'Think of your balance like a video game health bar — it goes up when you deposit (+) and down when you spend (−).'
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
