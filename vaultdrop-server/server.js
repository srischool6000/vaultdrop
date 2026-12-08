const express = require('express');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3000;

const DATA_DIR = path.join(__dirname, 'data');
const UPLOADS_DIR = path.join(__dirname, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'vault.json');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(DB_FILE, '[]', 'utf8');
}

function readVault() {
  try {
    return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch {
    return [];
  }
}

function writeVault(items) {
  fs.writeFileSync(DB_FILE, JSON.stringify(items, null, 2), 'utf8');
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (!req.uploadBatchId) {
      req.uploadBatchId = 'item-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex');
    }
    const dir = path.join(UPLOADS_DIR, req.uploadBatchId);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const safeName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  }
});

const upload = multer({ storage });

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Search items by name (never exposes the 9-digit code)
app.get('/api/items', (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase();
  const items = readVault();
  const filtered = q
    ? items.filter((item) => item.displayName.toLowerCase().includes(q))
    : items;

  res.json(
    filtered.map((item) => ({
      id: item.id,
      displayName: item.displayName,
      totalSize: item.totalSize,
      fileCount: item.attachments.length,
      uploadedAt: item.uploadedAt
    }))
  );
});

// Upload one or more files with a searchable name and 9-digit code
app.post('/api/upload', upload.array('files', 25), (req, res) => {
  const displayName = String(req.body.displayName || '').trim();
  const code = String(req.body.code || '').trim();
  const uploadedFiles = req.files || [];

  if (uploadedFiles.length === 0) {
    return res.status(400).json({ error: 'Please select at least one file.' });
  }
  if (!displayName) {
    return res.status(400).json({ error: 'Please enter a searchable name.' });
  }
  if (!/^\d{9}$/.test(code)) {
    return res.status(400).json({ error: 'Access code must be exactly 9 digits.' });
  }

  const totalSize = uploadedFiles.reduce((sum, f) => sum + f.size, 0);
  const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  const record = {
    id: req.uploadBatchId,
    displayName,
    totalSize,
    code,
    uploadedAt: `Uploaded at ${nowLabel}`,
    attachments: uploadedFiles.map((f) => ({
      originalName: f.originalname,
      storedFilename: f.filename,
      mimeType: f.mimetype || 'application/octet-stream',
      size: f.size
    }))
  };

  const items = readVault();
  items.unshift(record);
  writeVault(items);

  res.status(201).json({
    id: record.id,
    displayName: record.displayName,
    fileCount: record.attachments.length,
    totalSize: record.totalSize,
    uploadedAt: record.uploadedAt
  });
});

// Verify 9-digit code before revealing file list
app.post('/api/verify', (req, res) => {
  const id = String(req.body.id || '');
  const code = String(req.body.code || '').trim();

  if (!/^\d{9}$/.test(code)) {
    return res.status(400).json({ error: 'Please enter all 9 digits.' });
  }

  const items = readVault();
  const item = items.find((i) => i.id === id);
  if (!item) {
    return res.status(404).json({ error: 'Item not found.' });
  }
  if (item.code !== code) {
    return res.status(403).json({ error: 'Incorrect 9-digit code. Please try again.' });
  }

  res.json({
    attachments: item.attachments.map((att, index) => ({
      index,
      originalName: att.originalName,
      size: att.size
    }))
  });
});

// Download an individual file after verifying the 9-digit code
app.get('/api/download/:id/:index', (req, res) => {
  const id = String(req.params.id || '');
  const index = Number(req.params.index);
  const code = String(req.query.code || '').trim();

  const items = readVault();
  const item = items.find((i) => i.id === id);
  if (!item) {
    return res.status(404).send('Item not found.');
  }
  if (item.code !== code) {
    return res.status(403).send('Invalid 9-digit code.');
  }
  const att = item.attachments[index];
  if (!att) {
    return res.status(404).send('File not found.');
  }

  const filePath = path.join(UPLOADS_DIR, item.id, att.storedFilename);
  if (!fs.existsSync(filePath)) {
    return res.status(404).send('File missing on server.');
  }

  res.download(filePath, att.originalName);
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`VaultDrop server running at http://localhost:${PORT}`);
});
