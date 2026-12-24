// Pathways LMS: connects the app to its Firebase project.
// These values only identify the project; the security rules decide who can do what.
window.ROOTS_CONFIG = {
  // Homework file uploads need Firebase's pay-as-you-go (Blaze) plan. Leave false on the free plan;
  // students then hand in photos and files as a Google Drive or OneDrive link.
  files: false,
  // Sign in with Google or Microsoft. Turn each on after its sign-in method is switched on in the Firebase console
  // (Authentication > Sign-in method). Microsoft also needs an app registered in Microsoft Entra (free).
  sso: { google: false, microsoft: false },
  // Large schools with their own free Firebase project, opened at app.pathwayslearn.com/?s=KEY (see README):
  // schools: { bayaan: { name: 'Bayaan Academy', firebase: { apiKey: '…', authDomain: '…', projectId: '…', storageBucket: '…', messagingSenderId: '…', appId: '…' } } },
  schools: {},
  firebase: {
    apiKey: "AIzaSyByBv4BVs_kgE3MUUNcbGY8JX4wT7ELMzQ",
    authDomain: "roots-parent-voice.firebaseapp.com",
    projectId: "roots-parent-voice",
    storageBucket: "roots-parent-voice.firebasestorage.app",
    messagingSenderId: "108349802861",
    appId: "1:108349802861:web:6f785ffb55979d6c4cb264"
  }
};
