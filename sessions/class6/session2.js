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
      heading: 'Student Welcome Kit — Animated Tour',
      duration: '0:00 – 4:00',
      scenes: [
        {
          title: 'Opening Your Welcome Kit',
          text: 'When a parent helps open a student savings account, you get a welcome folder with your own student bank card and account details.',
          card: { bankName: 'Koshify Student Bank', holder: 'Diya Sharma', accountNo: '2048 0091 7342', type: 'Zero-Balance Savings' },
          chip: 'Welcome Kit Ready',
          tone: 'gold'
        },
        {
          title: 'Meet Your Account Number',
          text: 'Every savings account has a unique Account Number — just like a digital home address so the bank always knows which rupees belong to you.',
          card: { bankName: 'Koshify Student Bank', holder: 'Diya Sharma', accountNo: '2048 0091 7342', type: 'Unique Address' },
          chip: 'Account No: 2048 0091 7342',
          tone: 'gold'
        },
        {
          title: 'What Does Zero-Balance Mean?',
          text: 'Some adult accounts charge a fine if the balance gets low. A Zero-Balance student account lets you keep ₹500, ₹50, or even ₹0 with zero fine.',
          noteImg: 'Assets/Notes/500.avif',
          chip: 'Minimum Balance Required: ₹0',
          tone: 'gold'
        },
        {
          title: 'Even at ₹50 or ₹0 — No Penalty!',
          text: 'Whether you spend down to ₹50 or withdraw everything down to ₹0 for a school project, the bank charges ₹0 penalty.',
          noteImg: 'Assets/Notes/50.avif',
          chip: 'Penalty Fee: ₹0',
          tone: 'gold'
        },
        {
          title: 'Your Money Always Stays Yours',
          text: 'Depositing money in a bank never hands away ownership. Every rupee saved belongs to you, protected until you and your parents choose to use it.',
          coins: ['Assets/Coins/10.jpeg', 'Assets/Coins/20.avif'],
          chip: '100% Owned by the Saver',
          tone: 'gold'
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
