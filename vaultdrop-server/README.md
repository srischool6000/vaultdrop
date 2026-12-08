# VaultDrop Server (Cross-Device File Sharing)

This package lets **Device A** upload files with a searchable name and hidden 9-digit code, and lets **Device B** search for that name, enter the 9-digit code, and download the files.

## Option 1: Run on Your Computer (Same Wi-Fi)
1. Install [Node.js](https://nodejs.org/) (LTS) if you don't have it.
2. Open a terminal in this folder and run:
   ```bash
   npm install
   npm start
   ```
3. On **Device A** (this computer), open `http://localhost:3000`.
4. On **Device B** (your phone or another computer on the same Wi-Fi), open `http://<YOUR-COMPUTER-IP>:3000` (for example, `http://192.168.1.25:3000`).

## Option 2: Deploy Online (Any Device, Anywhere)
1. Push this folder to a GitHub repository.
2. Create a free Web Service on [Render](https://render.com/) or [Railway](https://railway.app/) connected to that repository:
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
3. Open the generated `https://...` URL on both Device A and Device B.
