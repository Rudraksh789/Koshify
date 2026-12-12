(() => {
  'use strict';

  window.KOSHIFY_FIREBASE_CONFIG = {
    apiKey: 'AIzaSyCFVRNlBH512p0_x6ENsnbayzw6stQ1UN0',
    authDomain: 'upi-vidya.firebaseapp.com',
    projectId: 'upi-vidya',
    storageBucket: 'upi-vidya.firebasestorage.app',
    messagingSenderId: '47042869952',
    appId: '1:447042869952:web:e61c7ec3fe83a00349ab25'
  };

  if (typeof firebase !== 'undefined' && window.KOSHIFY_FIREBASE_CONFIG) {
    if (!firebase.apps.length) {
      firebase.initializeApp(window.KOSHIFY_FIREBASE_CONFIG);
    }
    window.auth = firebase.auth();
    window.db = firebase.firestore();

    if (window.auth && firebase.auth?.Auth?.Persistence?.SESSION) {
      window.firebaseAuthReady = window.auth
        .setPersistence(firebase.auth.Auth.Persistence.SESSION)
        .catch(() => {});
    } else {
      window.firebaseAuthReady = Promise.resolve();
    }
  }
})();
