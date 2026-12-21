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
      heading: 'Parent Banking App Tour',
      duration: '0:00 – 4:00',
      noteImg: 'Assets/Notes/200.avif',
      controls: [
        { id: 'freeze', label: 'Freeze Card', state: 'Tap to lock instantly' },
        { id: 'limit', label: 'Daily Spend Limit', state: '₹200 / day' },
        { id: 'sms', label: 'Instant SMS Alert', state: '₹50 spent at Book Store' }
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
