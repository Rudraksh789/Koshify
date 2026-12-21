window.KOSHIFY_SESSIONS = window.KOSHIFY_SESSIONS || {};

window.KOSHIFY_SESSIONS[4] = {
  id: 4,
  unit: 1,
  classLevel: 6,
  title: 'Cash, Checks & Digital Transfers',
  subtitle: 'Speed Race',
  duration: '15 min',
  icon: 'transfer',
  phases: {
    story: {
      heading: '₹1,000 Bicycle Speed Race',
      duration: '0:00 – 4:00',
      noteImg: 'Assets/Notes/500.avif',
      racers: [
        { id: 'digital', label: 'Digital Transfer', time: '2 seconds', speed: 1.0, detail: 'One tap sends ₹1,000 instantly.' },
        { id: 'cash', label: 'Physical Cash', time: '18 seconds', speed: 0.55, detail: 'Counting two ₹500 notes by hand.' },
        { id: 'check', label: 'Paper Check', time: '2–3 days', speed: 0.22, detail: 'Signed, deposited, and cleared by banks.' }
      ]
    },
    activity: {
      type: 'payment-picker',
      heading: 'Pick the Best Payment Tool',
      duration: '4:00 – 11:00',
      instruction: 'Choose Cash, Check, or Digital Transfer for each situation.',
      tools: [
        { id: 'cash', label: 'Cash', img: 'Assets/Notes/10.avif' },
        { id: 'check', label: 'Paper Check', img: null },
        { id: 'digital', label: 'Digital Transfer', img: null }
      ],
      scenarios: [
        {
          id: 1,
          text: 'Buying a ₹10 samosa at a school stall with no internet.',
          answer: 'cash',
          explain: 'Cash works anywhere, even without internet or a phone.'
        },
        {
          id: 2,
          text: 'Sending ₹2,000 to a cousin living in another city right now.',
          answer: 'digital',
          explain: 'Digital transfers move money across cities in seconds.'
        },
        {
          id: 3,
          text: 'Paying school annual fees with a signed bank paper record.',
          answer: 'check',
          explain: 'Paper checks are signed by parents and cleared formally through banks.'
        },
        {
          id: 4,
          text: 'Giving ₹20 change to a friend standing right next to you.',
          answer: 'cash',
          explain: 'A real ₹20 note or coin is instant for tiny in-person amounts.',
          img: 'Assets/Coins/20.avif'
        }
      ]
    },
    quiz: {
      heading: 'Quick Check',
      duration: '11:00 – 15:00',
      questions: [
        {
          q: 'Which payment uses physical notes and coins?',
          options: [
            'Cash',
            'Digital transfer'
          ],
          correct: 0,
          explain: 'Cash consists of real currency notes and coins you can hold.'
        },
        {
          q: 'Which moves money faster between banks: a digital transfer or a paper check?',
          options: [
            'A digital transfer',
            'A paper check',
            'Both take 5 days'
          ],
          correct: 0,
          explain: 'Digital transfers settle in seconds, while paper checks take days to clear.'
        },
        {
          q: 'Who signs paper checks or approves bank transfers in a family?',
          options: [
            'Parents or guardians',
            'Class 6 students alone'
          ],
          correct: 0,
          explain: 'Parents or legal guardians always authorize checks and bank transfers.'
        }
      ]
    }
  }
};
