window.KOSHIFY_SESSIONS = window.KOSHIFY_SESSIONS || {};

window.KOSHIFY_SESSIONS[2] = {
  id: 2,
  unit: 1,
  classLevel: 6,
  title: 'Student Savings Accounts',
  subtitle: 'Zero-Balance Basics',
  duration: '15 min',
  icon: 'card',
  phases: {
    story: {
      heading: 'Student Savings Accounts',
      duration: '1:30',
      ctaLabel: 'Start Activity',
      scenes: [
        {
          id: 's2-1',
          time: '0:00 – 0:20',
          durationMs: 20000,
          title: 'Junior Student Welcome Kit',
          caption: "When you open a student savings account with a parent, the bank gives you a unique Account Number—your money's personal address."
        },
        {
          id: 's2-2',
          time: '0:20 – 0:45',
          durationMs: 25000,
          title: 'Regular vs. Zero-Balance Account',
          caption: 'Regular accounts often charge fines if your balance gets too low. Zero-Balance student accounts charge zero penalty fees—even at ₹0!'
        },
        {
          id: 's2-3',
          time: '0:45 – 1:10',
          durationMs: 25000,
          title: 'Who Owns the Money?',
          caption: 'Even though the bank holds your money safely and your parent supervises it, every single rupee still belongs 100% to you.'
        },
        {
          id: 's2-4',
          time: '1:10 – 1:30',
          durationMs: 20000,
          title: 'Interactive Penalty Calculator',
          caption: 'Tap any balance below to see how much penalty fee a Zero-Balance student account charges.'
        }
      ]
    },
    activity: {
      type: 'spot-penalty',
      heading: 'Spot the Penalty',
      duration: '4:00 – 11:00',
      instruction: 'Tap the fine each student pays on a zero-balance account.',
      accounts: [
        {
          id: 'acc-1',
          name: 'Riya',
          balance: 500,
          noteImg: 'Assets/Notes/500.avif',
          options: [0, 50, 100],
          correct: 0
        },
        {
          id: 'acc-2',
          name: 'Kabir',
          balance: 50,
          noteImg: 'Assets/Notes/50.avif',
          options: [0, 20, 50],
          correct: 0
        },
        {
          id: 'acc-3',
          name: 'Meera',
          balance: 0,
          noteImg: null,
          options: [0, 10, 100],
          correct: 0
        }
      ],
      takeaway: 'Every zero-balance student account charges ₹0 penalty — at ₹500, ₹50, or ₹0.'
    },
    quiz: {
      heading: 'Quick Check',
      duration: '11:00 – 15:00',
      questions: [
        {
          q: 'What is a "Zero-Balance" student account?',
          options: [
            'No penalty even if balance is ₹0',
            'Cannot save money',
            'An account that blocks all deposits'
          ],
          correct: 0,
          explain: 'Zero-balance accounts let students save freely with no minimum balance fine.'
        },
        {
          q: 'What unique number identifies every bank account?',
          options: [
            'An Account Number',
            'A secret nickname',
            'Your favorite color'
          ],
          correct: 0,
          explain: 'Just like a home address, an Account Number uniquely identifies your account.'
        },
        {
          q: 'Does money in a student savings account still belong to the saver?',
          options: [
            'Yes, always',
            'No',
            'Only on weekends'
          ],
          correct: 0,
          explain: 'Every rupee deposited stays yours while the bank keeps it safe.'
        }
      ]
    }
  }
};
