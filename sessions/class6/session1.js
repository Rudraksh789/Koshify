window.KOSHIFY_SESSIONS = window.KOSHIFY_SESSIONS || {};

window.KOSHIFY_SESSIONS[1] = {
  id: 1,
  unit: 1,
  classLevel: 6,
  title: 'What Is a Bank?',
  subtitle: 'Beyond the Piggy Bank',
  duration: '15 min',
  icon: 'bank',
  phases: {
    story: {
      heading: 'Aarav vs. Diya',
      duration: '0:00 – 4:00',
      noteImg: 'Assets/Notes/500.avif',
      coins: [
        'Assets/Coins/1.jpeg',
        'Assets/Coins/2.jpeg',
        'Assets/Coins/5.jpeg',
        'Assets/Coins/10.jpeg'
      ],
      beats: [
        {
          id: 'aarav',
          label: 'Aarav',
          text: 'Aarav carried his ₹500 birthday note to school in his bag — and it slipped out on the playground.',
          outcome: 'Lost forever'
        },
        {
          id: 'diya',
          label: 'Diya',
          text: 'Diya deposited her ₹500 note into her student bank account supervised by her parents.',
          outcome: 'Safe in digital vault'
        }
      ],
      takeaway: 'A bank is a secure digital vault supervised by your parents.'
    },
    activity: {
      type: 'safe-risky-poll',
      heading: 'Safe or Risky?',
      duration: '4:00 – 11:00',
      instruction: 'Vote thumbs up (Safe) or thumbs down (Risky) for each place to keep money.',
      scenarios: [
        {
          id: 1,
          label: 'Cash tucked under a mattress',
          img: 'Assets/Notes/500.avif',
          imgType: 'note',
          answer: 'risky',
          explain: 'Easy to lose, forget, or damage at home.'
        },
        {
          id: 2,
          label: 'Money in a student bank account',
          img: 'Assets/Notes/200.avif',
          imgType: 'note',
          answer: 'safe',
          explain: 'Protected inside a secure bank vault with parent oversight.'
        },
        {
          id: 3,
          label: '₹100 note loose in a school bag',
          img: 'Assets/Notes/100.webp',
          imgType: 'note',
          answer: 'risky',
          explain: 'Bags get opened, dropped, or misplaced during recess.'
        },
        {
          id: 4,
          label: 'Savings tracked in a parent-linked account',
          img: 'Assets/Notes/50.avif',
          imgType: 'note',
          answer: 'safe',
          explain: 'Every rupee is recorded digitally and supervised by parents.'
        },
        {
          id: 5,
          label: 'Coins left on a park bench',
          img: 'Assets/Coins/10.jpeg',
          imgType: 'coin',
          answer: 'risky',
          explain: 'Anyone walking by can pick up loose coins.'
        }
      ]
    },
    quiz: {
      heading: 'Quick Check',
      duration: '11:00 – 15:00',
      questions: [
        {
          q: 'Why do families keep savings in a bank?',
          options: [
            'To keep money safe from theft or loss',
            'To hide it forever'
          ],
          correct: 0,
          explain: 'Banks protect your money securely while letting your family track and use it safely.'
        },
        {
          q: "Who supervises a Class 6 student's bank account?",
          options: [
            'A parent or legal guardian',
            'A classmate'
          ],
          correct: 0,
          explain: 'Minor accounts are always supervised by a parent or legal guardian.'
        },
        {
          q: "Why can't you use physical coins from a piggy bank to pay on an app?",
          options: [
            'Money must be stored digitally in a bank first',
            'Apps only accept ₹500 notes'
          ],
          correct: 0,
          explain: 'Payment apps move digital money from a bank account, not physical coins directly.',
          visual: 'Assets/Coins/5.jpeg'
        }
      ]
    }
  }
};
