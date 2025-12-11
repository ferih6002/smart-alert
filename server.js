const express = require('express');
const multer = require('multer');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const bodyParser = require('body-parser');
const { WebSocketServer } = require('ws');

const app = express();
const PORT = process.env.PORT || 3000;
const UPLOAD_DIR = path.join(__dirname, 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

// DB
const dbFile = path.join(__dirname, 'reports.db');
const db = new sqlite3.Database(dbFile);
const initSql = fs.readFileSync(path.join(__dirname, 'init_db.sql'), 'utf8');
db.exec(initSql);

// Middleware
app.use(bodyParser.json());
app.use(express.static('public'));

// File upload
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const name = Date.now() + '-' + file.originalname.replace(/\s+/g,'_');
    cb(null, name);
  }
});
const upload = multer({ storage });

// --- API: استقبال بلاغ ---
app.post('/api/report', upload.single('media'), (req, res) => {
  try {
    const { type, description, latitude, longitude } = req.body;
    const media_path = req.file ? `/uploads/${req.file.filename}` : null;

    const severity = autoSeverity(classifyText(description || '', type));

    const stmt = db.prepare(`INSERT INTO reports
      (type, description, latitude, longitude, media_path, severity)
      VALUES (?, ?, ?, ?, ?, ?)`);
    stmt.run(type, description, latitude || null, longitude || null, media_path, severity, function(err) {
      if (err) {
        console.error(err);
        return res.status(500).json({ success:false, error: 'DB error' });
      }
      const id = this.lastID;
      const newReport = { id, type, description, latitude, longitude, media_path, severity, status: 'received', created_at: new Date() };

      // Broadcast via WebSocket
      broadcastWS({ action: 'new_report', report: newReport });

      // Placeholder: integrate with authority webhooks/SMS here.

      res.json({ success: true, report: newReport });
    });
    stmt.finalize();
  } catch (e) {
    console.error(e);
    res.status(500).json({ success:false, error: 'Server error' });
  }
});

// --- API: اعرض البلاغات ---
app.get('/api/reports', (req, res) => {
  db.all('SELECT * FROM reports ORDER BY created_at DESC', [], (err, rows) => {
    if (err) return res.status(500).json({ success:false, error: 'DB error' });
    res.json({ success:true, reports: rows });
  });
});

// --- API: تحديث حالة البلاغ ---
app.post('/api/report/:id/status', (req, res) => {
  const id = req.params.id;
  const { status } = req.body;
  db.run('UPDATE reports SET status = ? WHERE id = ?', [status, id], function(err) {
    if (err) return res.status(500).json({ success:false, error: 'DB error' });
    broadcastWS({ action: 'update_status', id: Number(id), status });
    res.json({ success:true });
  });
});

// serve uploads
app.use('/uploads', express.static(UPLOAD_DIR));

/* ------------------------
   WebSocket (Realtime)
   ------------------------ */
const server = app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
const wss = new WebSocketServer({ server });

function broadcastWS(obj) {
  const msg = JSON.stringify(obj);
  wss.clients.forEach(client => {
    if (client.readyState === 1) client.send(msg);
  });
}

wss.on('connection', (ws) => {
  console.log('Admin connected via WS');
  ws.on('message', (msg) => {
    console.log('WS msg:', msg.toString());
  });
});

/* ------------------------
   Helper functions
   ------------------------ */
function classifyText(text, type) {
  const t = (text || '').toLowerCase();
  if (type && type.toLowerCase().includes('زلزال')) return 'زلزال';
  if (t.includes('حريق') || t.includes('دخان')) return 'حريق';
  if (t.includes('انهيار') || t.includes('سقوط')) return 'انهيار';
  if (t.includes('اصطدام') || t.includes('حادث')) return 'حادث مروري';
  return type || 'حادث عام';
}

function autoSeverity(label) {
  const high = ['حريق','انهيار','زلزال'];
  if (high.includes(label)) return 'high';
  if (label.includes('حادث')) return 'medium';
  return 'low';
}
