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
      heading: 'What Is a Bank?',
      duration: '1:30',
      ctaLabel: 'Start Class Poll',
      scenes: [
        {
          id: 's1-1',
          time: '0:00 – 0:20',
          durationMs: 20000,
          title: 'Two Choices for ₹500',
          caption: 'Meet Aarav and Diya. Both received ₹500 for their birthday—but chose two very different places to keep it.'
        },
        {
          id: 's1-2',
          time: '0:20 – 0:45',
          durationMs: 25000,
          title: 'Piggy Bank vs. Digital Vault',
          caption: 'Cash at home or in a bag can be lost, damaged, or stolen. Money in a bank stays protected inside a digital vault.'
        },
        {
          id: 's1-3',
          time: '0:45 – 1:10',
          durationMs: 25000,
          title: 'Paying for a ₹150 Science Kit',
          caption: "You can't push paper notes into a screen! Banks turn physical cash into safe digital money."
        },
        {
          id: 's1-4',
          time: '1:10 – 1:30',
          durationMs: 20000,
          title: 'Why Families Choose Banks',
          caption: '1. Safe from Loss/Theft  ·  2. Parent Supervised  ·  3. Ready for Digital Payments.'
        }
      ]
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
