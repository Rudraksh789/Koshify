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
      heading: 'Aarav vs. Diya — Animated Story',
      duration: '0:00 – 4:00',
      scenes: [
        {
          title: 'Birthday Morning!',
          text: 'Aarav and his sister Diya both receive a crisp ₹500 birthday note from their grandparents.',
          noteImg: 'Assets/Notes/500.avif',
          chip: 'Both start with ₹500',
          tone: 'gold'
        },
        {
          title: 'Aarav Takes Cash to School',
          text: 'Aarav folds his ₹500 note and puts it loosely inside his school bag pocket before leaving for school.',
          noteImg: 'Assets/Notes/500.avif',
          chip: 'Risky: Loose cash in bag',
          tone: 'danger'
        },
        {
          title: 'Recess Accident',
          text: 'While running on the playground, Aarav unzips his bag for a water bottle — and his ₹500 note flutters away unnoticed.',
          noteImg: 'Assets/Notes/500.avif',
          noteAnim: 'danger',
          chip: 'Lost forever: ₹0 left',
          tone: 'danger'
        },
        {
          title: 'Diya Visits the Bank With Parents',
          text: 'Instead of carrying her cash everywhere, Diya deposits her ₹500 note into her student bank account supervised by her parents.',
          noteImg: 'Assets/Notes/500.avif',
          chip: 'Deposited safely: ₹500',
          tone: 'gold'
        },
        {
          title: 'Safe Like a Digital Vault',
          text: 'Even if Diya forgets her bag or drops her wallet, her ₹500 stays safely recorded inside the bank under her parent-linked account.',
          coins: ['Assets/Coins/1.jpeg', 'Assets/Coins/2.jpeg', 'Assets/Coins/5.jpeg', 'Assets/Coins/10.jpeg'],
          chip: 'Protected 24×7',
          tone: 'gold'
        },
        {
          title: 'The Big Lesson',
          text: 'A bank is a secure digital vault supervised by parents — and money must be stored digitally in a bank before you can use it on payment apps.',
          noteImg: 'Assets/Notes/500.avif',
          chip: 'Bank = Safe Digital Vault',
          tone: 'gold'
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
