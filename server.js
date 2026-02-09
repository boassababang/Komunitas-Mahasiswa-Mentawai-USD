const express = require('express');
const cors = require('cors');
const multer = require('multer');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({limit: '50mb'}));

const UPLOAD_DIR = path.join(__dirname, 'uploads');
if(!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({storage, limits: { fileSize: 500 * 1024 * 1024 }});

// Simple in-memory store (for demo only)
let NEWS = [];
let DOCS = [];
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123';

app.post('/api/login', (req, res) => {
  const { password } = req.body;
  if(password === ADMIN_PASSWORD) return res.json({ ok: true, token: 'local-demo-token' });
  return res.status(401).json({ ok:false });
});

app.get('/api/news', (req, res) => res.json(NEWS));
app.post('/api/news', upload.fields([{name:'image'},{name:'video'},{name:'document'}]), (req, res) => {
  try{
    const body = req.body;
    const item = {
      id: Date.now(),
      title: body.title,
      content: body.content,
      author: body.author,
      nim: body.nim,
      year: Number(body.year)||new Date().getFullYear(),
      date: new Date().toISOString().slice(0,10),
      image: req.files && req.files.image && req.files.image[0] ? '/uploads/'+path.basename(req.files.image[0].path) : null,
      video: req.files && req.files.video && req.files.video[0] ? '/uploads/'+path.basename(req.files.video[0].path) : null,
      document: req.files && req.files.document && req.files.document[0] ? '/uploads/'+path.basename(req.files.document[0].path) : null
    };
    NEWS.unshift(item);
    return res.json({ok:true, item});
  }catch(e){ console.error(e); return res.status(500).json({ok:false, error:e.message}); }
});

app.get('/api/docs', (req, res) => res.json(DOCS));
app.post('/api/docs', upload.single('file'), (req, res) => {
  const file = req.file;
  if(!file) return res.status(400).json({ok:false});
  const doc = { id: Date.now(), title: req.body.title || file.originalname, url: '/uploads/'+path.basename(file.path) };
  DOCS.unshift(doc);
  res.json({ok:true, doc});
});

app.use('/uploads', express.static(UPLOAD_DIR));

const port = process.env.PORT || 3000;
app.listen(port, ()=>console.log('Server running on', port));
