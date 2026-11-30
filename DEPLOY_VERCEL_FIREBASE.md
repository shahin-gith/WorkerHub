# Deploying WorkerHub Singapore on Vercel with Firebase Google Login

This project is pre-configured with Firebase project **`tactile-ranger-mg33w`** (see `firebase-applet-config.json`), Cloud Firestore database **`ai-studio-workerhubsingapo-4d3c5a04-761e-4dd4-8ea9-83069ea63a28`**, and hardened `firestore.rules`.

## Step 1: Deploy to Vercel
1. Push this repository to GitHub / GitLab / Bitbucket (or run `npx vercel` from CLI).
2. In **Vercel Dashboard → Add New Project**, import your repository.
3. Keep default Vite settings:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Click **Deploy**. Your live URL will look like `https://your-app-name.vercel.app`.

## Step 2: Enable & Authorize Google Login in Firebase Console
1. Open [Firebase Console](https://console.firebase.google.com/project/tactile-ranger-mg33w/authentication/providers).
2. Under **Authentication → Sign-in method**, ensure **Google** is **Enabled** and has a **Project support email** selected.
3. Go to **Authentication → Settings → Authorized domains** and click **Add domain**:
   - Add your Vercel domain (e.g. `your-app-name.vercel.app`) and any custom domain you bind.
   - *(Note: `localhost` is already authorized for local testing.)*
4. Test **Sign in with Google** on your deployed Vercel URL—popup login will work immediately.

## Step 3: Verify Firestore Rules (if customizing)
- Rules are stored in `firestore.rules` and already deployed to your project.
- If you edit `firestore.rules`, deploy them using the Firebase CLI:
  ```bash
  npm install -g firebase-tools
  firebase login
  firebase deploy --only firestore:rules --project tactile-ranger-mg33w
  ```
