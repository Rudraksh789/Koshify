/**
 * Koshify Class 6 Metadata Config
 * Pure metadata: list of sessions, titles, thumbnails, and unlock order.
 * Zero engine logic.
 */
window.KOSHIFY_CLASS6_CONFIG = {
  classLevel: 6,
  title: 'Class 6 · Financial Literacy',
  totalPlannedSessions: 100,
  sessions: [
    {
      sessionId: 1,
      slug: 'session-01',
      unit: 1,
      title: 'What Is a Bank?',
      subtitle: 'The Great ₹2,000 Cookie Jar Incident',
      duration: '15 min',
      thumbnail: 'bank-vault.svg',
      path: './sessions/session-01/index.html',
      unlockOrder: 1
    },
    {
      sessionId: 2,
      slug: 'session-02',
      unit: 1,
      title: 'Student Savings Accounts',
      subtitle: 'The ₹0 Penalty Mystery',
      duration: '15 min',
      thumbnail: 'card.svg',
      path: './sessions/session-02/index.html',
      unlockOrder: 2
    },
    {
      sessionId: 3,
      slug: 'session-03',
      unit: 1,
      title: 'Reading a Simple Passbook',
      subtitle: 'The Diary That Never Forgets',
      duration: '15 min',
      thumbnail: 'passbook.svg',
      path: './sessions/session-03/index.html',
      unlockOrder: 3
    },
    {
      sessionId: 4,
      slug: 'session-04',
      unit: 1,
      title: 'Cash, Checks & Digital Transfers',
      subtitle: 'The Three-Lane Payment Race',
      duration: '15 min',
      thumbnail: 'rupee-transfer.svg',
      path: './sessions/session-04/index.html',
      unlockOrder: 4
    },
    {
      sessionId: 5,
      slug: 'session-05',
      unit: 1,
      title: 'Parent Controls & Card Safety',
      subtitle: 'Operation Freeze',
      duration: '15 min',
      thumbnail: 'shield.svg',
      path: './sessions/session-05/index.html',
      unlockOrder: 5
    }
  ]
};
