window.KOSHIFY_SESSIONS = window.KOSHIFY_SESSIONS || {};

window.KOSHIFY_SESSIONS[5] = {
  id: 5,
  unit: 1,
  classLevel: 6,
  title: 'Parent Controls & Card Safety',
  subtitle: 'Stay Protected',
  duration: '15 min',
  icon: 'shield',
  phases: {
    story: {
      heading: 'Parent Banking App — Safety Tour',
      duration: '0:00 – 4:00',
      scenes: [
        {
          title: 'Meet Your Safety Shield',
          text: 'A student bank card never travels alone. It stays linked to your parent’s banking app with instant safety controls built right in.',
          card: { bankName: 'Parent Control App', holder: 'Linked Student Card', accountNo: '•••• •••• •••• 4821', type: 'Protected Mode' },
          chip: 'Real-Time Protection Active',
          tone: 'gold'
        },
        {
          title: 'Button 1: Freeze Card',
          text: 'Lost your card at school or in the park? One tap on Freeze Card locks it instantly so nobody else can spend even ₹1.',
          chip: 'Freeze Card: LOCKED Instantly',
          tone: 'danger'
        },
        {
          title: 'Button 2: Daily Spend Limit (₹200)',
          text: 'Parents can set a small daily limit like ₹200 so a student card can never spend more than planned in a single day.',
          noteImg: 'Assets/Notes/200.avif',
          chip: 'Daily Spend Limit: ₹200 / day',
          tone: 'gold'
        },
        {
          title: 'Feature 3: Instant SMS Alert',
          text: 'Every time money leaves the account, an SMS pops up on your parent’s phone right away showing the exact rupee amount and shop.',
          noteImg: 'Assets/Notes/50.avif',
          chip: 'SMS Alert: ₹50 spent at Book Store',
          tone: 'gold'
        },
        {
          title: 'Fast Action Beats Mistakes',
          text: 'Turning off your phone or deleting the app does NOT stop a lost card. Telling your parent right away so they can tap Freeze Card does!',
          chip: '1. Tell Parent → 2. Freeze → 3. Check SMS',
          tone: 'gold'
        }
      ]
    },
    activity: {
      type: 'emergency-drill',
      heading: '60-Second Emergency Drill',
      duration: '4:00 – 11:00',
      scenario: 'You realize your student card fell out of your pocket at the park.',
      instruction: 'Tap the 3 recovery steps in the exact right order.',
      correctOrder: [1, 2, 3],
      steps: [
        { id: 3, text: 'Check SMS alerts for unknown spending' },
        { id: 1, text: 'Tell parent immediately' },
        { id: 2, text: 'Parent taps Freeze Card' }
      ]
    },
    quiz: {
      heading: 'Quick Check',
      duration: '11:00 – 15:00',
      questions: [
        {
          q: 'What app feature stops anyone from using a lost bank card?',
          options: [
            'Instant Card Lock / Freeze',
            'Turning off your phone',
            'Deleting the banking app'
          ],
          correct: 0,
          explain: 'Freezing the card blocks any transactions immediately while your money stays safe.'
        },
        {
          q: 'How can parents limit daily spending on a student card?',
          options: [
            'Set a small daily spending limit in the app',
            'Checking balance once a year',
            'Keeping the card in a drawer forever'
          ],
          correct: 0,
          explain: 'A daily limit (like ₹200) keeps spending controlled and predictable.'
        },
        {
          q: 'Why are instant SMS alerts helpful?',
          options: [
            'They notify parents right away whenever money moves',
            'They stop the card from expiring',
            'They add extra interest automatically'
          ],
          correct: 0,
          explain: 'Real-time alerts let parents spot unauthorized activity within seconds.'
        }
      ]
    }
  }
};
