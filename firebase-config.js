/**
 * Firebase Configuration for "start-up??"
 *
 * Setup Instructions:
 * 1. Go to https://console.firebase.google.com/ and create (or select) a project.
 * 2. Enable Authentication -> Sign-in method -> Google.
 * 3. Create a Cloud Firestore database and deploy the rules from `firestore.rules`.
 * 4. In Project Settings -> Your apps -> Add Web App, copy your `firebaseConfig`
 *    object and replace the placeholder values below.
 */

export const firebaseConfig = {
  apiKey: "AIzaSyB58T1IRQG3OZgnlMkmXmYdse-0mbjM8J8",
  authDomain: "startup-ideas2248.firebaseapp.com",
  projectId: "startup-ideas2248",
  storageBucket: "startup-ideas2248.firebasestorage.app",
  messagingSenderId: "99202627364",
  appId: "1:99202627364:web:5a3d00f6ad38bc249ae5b1",
  measurementId: "G-SETWYXJKZQ",
};

/**
 * Returns true once placeholder credentials above have been replaced.
 */
export function isFirebaseConfigured() {
  return (
    Boolean(firebaseConfig.apiKey) &&
    !firebaseConfig.apiKey.startsWith("YOUR_") &&
    Boolean(firebaseConfig.projectId) &&
    !firebaseConfig.projectId.startsWith("YOUR_")
  );
}
