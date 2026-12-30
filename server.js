require('dotenv').config();
'use strict';
const http = require('http');
const fs   = require('fs');
const path = require('path');
const crypto = require('crypto');
const { connectDB, getDb } = require('./db');

const PORT       = process.env.PORT || 8080;
const BASE_DIR   = __dirname;
const UPLOAD_DIR = path.join(BASE_DIR, 'uploads');

fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// -- MIME ----------------------------------------------------------------------
const MIME_MAP = {
  '.html':'text/html','.css':'text/css','.js':'application/javascript',
  '.json':'application/json','.png':'image/png','.jpg':'image/jpeg',
  '.jpeg':'image/jpeg','.gif':'image/gif','.svg':'image/svg+xml',
  '.ico':'image/x-icon','.webp':'image/webp','.mp4':'video/mp4',
  '.webm':'video/webm','.mp3':'audio/mpeg','.wav':'audio/wav',
  '.ogg':'audio/ogg','.woff':'font/woff','.woff2':'font/woff2','.ttf':'font/ttf',
};
const EXT_TO_MIME = {
  '.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png',
  '.gif':'image/gif','.webp':'image/webp','.svg':'image/svg+xml',
  '.mp4':'video/mp4','.webm':'video/webm',
  '.mp3':'audio/mpeg','.wav':'audio/wav','.ogg':'audio/ogg',
};

// -- Default data --------------------------------------------------------------
const DEF_SETTINGS = {
  storeName: 'ShopHere.in', logo: '', primaryColor: '#f97316',
  announcementBar: 'Free shipping on orders above Rs.999',
  scrollingText: 'Welcome to ShopHere.in   |  Delivery at your doorstep   |  We maintain quality products with reasonable price ',
  contactEmail: '', contactPhone: '', contactAddress: '',
  freeShippingThreshold: 999, footerText: '',
  termsAndConditions: 'These are the terms and conditions for ShopHere.in. By using this website you agree to our terms.',
  privacyPolicy: 'We respect your privacy. Your personal information is kept safe and never shared with third parties.',
  returnPolicy: '', faqText: '',
  adminUsername: 'admin', adminPassword: 'admin123',
  bannerHeight: 380, bannerTextSize: 'large',
  bodyTextColor: '#1e293b', headingColor: '#1e293b', linkColor: '#f97316'
};

const DEF_CATS    = ['Electronics','Fashion','Kitchen','Sports','Beauty','Books','Toys','Home'];

const DEF_BANNERS = [
  { id:1, bgGradient:'linear-gradient(135deg,#1e293b,#f97316)', bgImage:'',
    headline:'Welcome to ShopHere.in ', subtitle:"India's favourite online store",
    ctaLabel:'Shop Now', ctaUrl:'#', active:true },
];

const DEF_PRODUCTS = [
  {id:1,name:'Samsung Galaxy S24',brand:'Samsung',category:'Electronics',price:64999,originalPrice:79999,rating:4.5,reviewCount:1240,stock:50,badge:'deal',featured:true,images:[],videos:[],audios:[],description:'Latest Samsung flagship with AI features.'},
  {id:2,name:'Nike Air Max 270',brand:'Nike',category:'Fashion',price:7999,originalPrice:11999,rating:4.3,reviewCount:856,stock:30,badge:'new',featured:true,images:[],videos:[],audios:[],description:'Comfortable running shoes with air cushion.'},
  {id:3,name:'Instant Pot Duo 7-in-1',brand:'Instant Pot',category:'Kitchen',price:5499,originalPrice:7999,rating:4.7,reviewCount:2105,stock:20,badge:'hot',featured:false,images:[],videos:[],audios:[],description:'7-in-1 electric pressure cooker.'},
  {id:4,name:'Sony WH-1000XM5',brand:'Sony',category:'Electronics',price:24999,originalPrice:34999,rating:4.8,reviewCount:3200,stock:15,badge:'deal',featured:true,images:[],videos:[],audios:[],description:'Industry-leading noise cancelling headphones.'},
  {id:5,name:"Levi's 501 Jeans",brand:"Levi's",category:'Fashion',price:2999,originalPrice:4999,rating:4.2,reviewCount:650,stock:80,badge:'',featured:false,images:[],videos:[],audios:[],description:'Classic straight fit jeans.'},
  {id:6,name:'Prestige Induction Cooktop',brand:'Prestige',category:'Kitchen',price:2299,originalPrice:3499,rating:4.1,reviewCount:420,stock:40,badge:'new',featured:false,images:[],videos:[],audios:[],description:'Energy efficient induction cooktop.'},
  {id:7,name:'Apple AirPods Pro 2',brand:'Apple',category:'Electronics',price:21999,originalPrice:26999,rating:4.9,reviewCount:5100,stock:25,badge:'hot',featured:true,images:[],videos:[],audios:[],description:'Active noise cancellation earbuds.'},
  {id:8,name:'Adidas Ultraboost 23',brand:'Adidas',category:'Sports',price:9999,originalPrice:14999,rating:4.4,reviewCount:780,stock:35,badge:'deal',featured:false,images:[],videos:[],audios:[],description:'High performance running shoes.'},
  {id:9,name:'Nikon Z50 Camera',brand:'Nikon',category:'Electronics',price:58999,originalPrice:72000,rating:4.6,reviewCount:310,stock:10,badge:'',featured:true,images:[],videos:[],audios:[],description:'Mirrorless camera with 20.9MP sensor.'},
  {id:10,name:'Bosch Mixer Grinder',brand:'Bosch',category:'Kitchen',price:3799,originalPrice:5200,rating:4.3,reviewCount:890,stock:60,badge:'deal',featured:false,images:[],videos:[],audios:[],description:'Powerful 800W mixer grinder.'},
  {id:11,name:'Puma Track Jacket',brand:'Puma',category:'Sports',price:1999,originalPrice:3500,rating:4.0,reviewCount:230,stock:45,badge:'new',featured:false,images:[],videos:[],audios:[],description:'Lightweight sports track jacket.'},
  {id:12,name:'JBL Flip 6 Speaker',brand:'JBL',category:'Electronics',price:8999,originalPrice:12999,rating:4.5,reviewCount:1500,stock:55,badge:'',featured:false,images:[],videos:[],audios:[],description:'Portable waterproof bluetooth speaker.'},
];

// -- Counters (set by deriveCounters after DB init) ----------------------------
let nextPid = 1;
let nextOid = 1;
let nextBid = 1;

// -- Database seeding (runs once when collections are empty) -------------------
async function seedCollections() {
  const db = getDb();
  const prodCount = await db.collection('products').countDocuments();
  if (prodCount === 0) {
    await db.collection('products').insertMany(DEF_PRODUCTS);
    console.log('[SEED] products inserted');
  }
  const catCount = await db.collection('categories').countDocuments();
  if (catCount === 0) {
    await db.collection('categories').insertMany(DEF_CATS.map(name => ({ name })));
    console.log('[SEED] categories inserted');
  }
  const banCount = await db.collection('banners').countDocuments();
  if (banCount === 0) {
    await db.collection('banners').insertMany(DEF_BANNERS);
    console.log('[SEED] banners inserted');
  }
  const setCount = await db.collection('settings').countDocuments();
  if (setCount === 0) {
    await db.collection('settings').insertOne(DEF_SETTINGS);
    console.log('[SEED] settings inserted');
  }
}

// -- Counter derivation --------------------------------------------------------
async function deriveCounters() {
  const db = getDb();
  // nextPid
  const pidAgg = await db.collection('products').aggregate([
    { $group: { _id: null, maxId: { $max: '$id' } } }
  ]).toArray();
  nextPid = pidAgg.length > 0 ? (pidAgg[0].maxId || 0) + 1 : 1;

  // nextBid
  const bidAgg = await db.collection('banners').aggregate([
    { $group: { _id: null, maxId: { $max: '$id' } } }
  ]).toArray();
  nextBid = bidAgg.length > 0 ? (bidAgg[0].maxId || 0) + 1 : 1;

  // nextOid -- parse numeric suffix from "ORDnnnnnn"
  const allOrders = await db.collection('orders').find({}, { projection: { id: 1 } }).toArray();
  const maxONum = allOrders.reduce((m, o) => {
    const n = parseInt(String(o.id || '').replace(/\D+/g, '') || '0');
    return Math.max(m, n);
  }, 0);
  nextOid = maxONum + 1;

  console.log(`[DB] nextPid:${nextPid} nextOid:${nextOid} nextBid:${nextBid}`);
}

// -- Multipart parser ----------------------------------------------------------
// Reads entire body then splits on boundary -- handles multiple files per field name
function parseMultipart(req) {
  return new Promise((resolve) => {
    const ct = req.headers['content-type'] || '';
    const bm = ct.match(/boundary=(?:"([^"]+)"|([^\s;]+))/i);
    if (!bm) return resolve({ fields:{}, files:[] });

    const BOUNDARY = '--' + (bm[1]||bm[2]).trim();
    const bufs = [];
    req.on('data', c => bufs.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on('error', () => resolve({ fields:{}, files:[] }));
    req.on('end', () => {
      try {
        const body   = Buffer.concat(bufs);
        const fields = {};
        const files  = [];
        const bBuf   = Buffer.from(BOUNDARY);
        const CRLF   = Buffer.from('\r\n');
        const CRLF2  = Buffer.from('\r\n\r\n');

        // Find all boundary positions
        const positions = [];
        let search = 0;
        while (true) {
          const pos = body.indexOf(bBuf, search);
          if (pos === -1) break;
          positions.push(pos);
          search = pos + bBuf.length;
        }

        for (let i = 0; i < positions.length; i++) {
          const start = positions[i] + bBuf.length;
          // skip \r\n after boundary
          let partStart = start;
          if (body[partStart]===13 && body[partStart+1]===10) partStart += 2;
          // check for closing --
          if (body[partStart]===45 && body[partStart+1]===45) break;

          const end = (i+1 < positions.length) ? positions[i+1] : body.length;
          const part = body.slice(partStart, end);

          // strip trailing \r\n before next boundary
          const stripped = (part.length>=2 && part[part.length-2]===13 && part[part.length-1]===10)
            ? part.slice(0,-2) : part;

          const hdrEnd = stripped.indexOf(CRLF2);
          if (hdrEnd === -1) continue;

          const hdrStr  = stripped.slice(0, hdrEnd).toString('utf8');
          const content = stripped.slice(hdrEnd + 4);

          const nameM  = hdrStr.match(/name="([^"]+)"/i);
          const fileM  = hdrStr.match(/filename="([^"]*)"/i);
          const ctypeM = hdrStr.match(/Content-Type:\s*([^\r\n;]+)/i);

          if (!nameM) continue;
          const fieldName = nameM[1];

          if (fileM && fileM[1]) {
            const ext    = path.extname(fileM[1]).toLowerCase();
            let   mime   = ctypeM ? ctypeM[1].trim() : '';
            if (!mime || mime === 'application/octet-stream') mime = EXT_TO_MIME[ext] || 'application/octet-stream';
            files.push({ fieldName, filename: fileM[1], mimeType: mime, data: content });
          } else {
            // text field -- append if repeated key
            const val = content.toString('utf8');
            if (fields[fieldName] !== undefined) {
              if (!Array.isArray(fields[fieldName])) fields[fieldName] = [fields[fieldName]];
              fields[fieldName].push(val);
            } else {
              fields[fieldName] = val;
            }
          }
        }
        resolve({ fields, files });
      } catch(e) {
        console.error('[MP ERROR]', e.message);
        resolve({ fields:{}, files:[] });
      }
    });
  });
}

// -- Cloudinary ----------------------------------------------------------------
// -- Backblaze B2 Storage (permanent, scales forever, ~free for your store) ---
// Bucket: shophere-media (private) -- served via signed download URLs
// Set B2_KEY_ID, B2_APP_KEY in Render env vars.

const B2_KEY_ID  = process.env.B2_KEY_ID  || '0053f30ddafb31b0000000002';
const B2_APP_KEY = process.env.B2_APP_KEY  || 'K005qB+W0bPjU9e3ZY2lvj8NGlFrTso';
const B2_BUCKET_ID   = process.env.B2_BUCKET_ID   || 'f3cfd370fd9d9a7fab13011b';
const B2_BUCKET_NAME = process.env.B2_BUCKET_NAME || 'shophere-media';

// Cached auth token -- refreshed automatically on expiry
let _b2Auth = null;

async function getB2Auth() {
  if (_b2Auth && _b2Auth.expiresAt > Date.now()) return _b2Auth;
  const https = require('https');
  return new Promise((resolve, reject) => {
    const auth = Buffer.from(B2_KEY_ID + ':' + B2_APP_KEY).toString('base64');
    const req = https.request({
      hostname: 'api.backblazeb2.com',
      path: '/b2api/v2/b2_authorize_account',
      method: 'GET',
      headers: { 'Authorization': 'Basic ' + auth }
    }, (res) => {
      let b = ''; res.on('data', d => b += d);
      res.on('end', () => {
        try {
          const j = JSON.parse(b);
          if (j.authorizationToken) {
            _b2Auth = {
              token: j.authorizationToken,
              apiUrl: j.apiUrl,
              downloadUrl: j.downloadUrl,
              uploadUrl: null, uploadToken: null,
              expiresAt: Date.now() + 23 * 60 * 60 * 1000 // 23 hours
            };
            console.log('[B2] authorized -- apiUrl:', j.apiUrl);
            resolve(_b2Auth);
          } else {
            reject(new Error('B2 auth failed: ' + b));
          }
        } catch(e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function getB2UploadUrl(auth) {
  if (auth.uploadUrl && auth.uploadToken) return auth;
  const https = require('https');
  return new Promise((resolve, reject) => {
    const body = JSON.stringify({ bucketId: B2_BUCKET_ID });
    const apiHost = new URL(auth.apiUrl).hostname;
    const req = https.request({
      hostname: apiHost,
      path: '/b2api/v2/b2_get_upload_url',
      method: 'POST',
      headers: {
        'Authorization': auth.token,
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(body)
      }
    }, (res) => {
      let b = ''; res.on('data', d => b += d);
      res.on('end', () => {
        try {
          const j = JSON.parse(b);
          if (j.uploadUrl) {
            auth.uploadUrl = j.uploadUrl;
            auth.uploadToken = j.authorizationToken;
            resolve(auth);
          } else { reject(new Error('getUploadUrl failed: ' + b)); }
        } catch(e) { reject(e); }
      });
    });
    req.on('error', reject);
    req.write(body); req.end();
  });
}

async function uploadToB2(fileData, mimeType, filename) {
  try {
    const ext  = path.extname(filename).toLowerCase() || '.jpg';
    const name = Date.now() + '_' + crypto.randomBytes(4).toString('hex') + ext;

    const auth = await getB2Auth();
    // Reset upload URL cache each time to avoid stale tokens
    auth.uploadUrl = null; auth.uploadToken = null;
    await getB2UploadUrl(auth);

    const sha1 = crypto.createHash('sha1').update(fileData).digest('hex');
    const parsedUploadUrl = new URL(auth.uploadUrl);
    const uploadHost = parsedUploadUrl.hostname;
    const uploadPath = parsedUploadUrl.pathname + (parsedUploadUrl.search || '');

    return new Promise((resolve) => {
      const https = require('https');
      const req = https.request({
        hostname: uploadHost,
        path: uploadPath,
        method: 'POST',
        headers: {
          'Authorization': auth.uploadToken,
          'X-Bz-File-Name': encodeURIComponent('uploads/' + name),
          'Content-Type': mimeType || 'application/octet-stream',
          'Content-Length': fileData.length,
          'X-Bz-Content-Sha1': sha1
        }
      }, (res) => {
        let b = ''; res.on('data', d => b += d);
        res.on('end', () => {
          try {
            const j = JSON.parse(b);
            if (j.fileId) {
              // Generate a signed download URL valid for 7 days (604800 seconds)
              // Served via /api/b2img/ proxy so private bucket works for customers
              const signedUrl = `/api/b2img/uploads/${name}`;
              console.log('[B2] uploaded:', name, '→', signedUrl);
              resolve(signedUrl);
            } else {
              console.error('[B2] upload failed:', j.message || b);
              // Reset upload URL on error so next call gets a fresh one
              auth.uploadUrl = null; auth.uploadToken = null;
              resolve(null);
            }
          } catch(e) { resolve(null); }
        });
      });
      req.on('error', (e) => {
        console.error('[B2] request error:', e.message);
        auth.uploadUrl = null; auth.uploadToken = null;
        resolve(null);
      });
      req.write(fileData); req.end();
    });
  } catch(e) {
    console.error('[B2] unexpected error:', e.message);
    return null;
  }
}

// No-op kept so any old calls don't crash
async function loadCloudinaryConfig() {
  console.log('[B2-STORAGE] configured -- bucket:', B2_BUCKET_NAME);
}

// Unified upload function -- all media goes to Backblaze B2
async function uploadToGitHub(fileData, mimeType, filename) {
  return uploadToB2(fileData, mimeType, filename);
}

async function uploadToCloudinary(fileData, mimeType, filename) {
  return uploadToB2(fileData, mimeType, filename);
}

// Fetch a supplier image URL and re-upload to B2
async function mirrorImageToCloudinary(imageUrl) {
  if (!imageUrl || !imageUrl.startsWith('http')) return imageUrl;
  if (imageUrl.includes('backblazeb2.com')) return imageUrl;
  if (imageUrl.includes('/api/b2img/')) return imageUrl;

  return new Promise((resolve) => {
    try {
      const https  = require('https');
      const http2  = require('http');
      const client = imageUrl.startsWith('https') ? https : http2;
      let parsedUrl;
      try { parsedUrl = new URL(imageUrl); } catch(e) { resolve(imageUrl); return; }

      const req = client.get({
        hostname: parsedUrl.hostname,
        path: parsedUrl.pathname + parsedUrl.search,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'image/webp,image/apng,image/*,*/*;q=0.8',
          'Accept-Language': 'en-US,en;q=0.9',
          'Referer': parsedUrl.origin + '/',
          'sec-fetch-dest': 'image',
          'sec-fetch-mode': 'no-cors',
          'sec-fetch-site': 'cross-site'
        },
        timeout: 20000
      }, (res) => {
        // Follow redirects
        if ((res.statusCode === 301 || res.statusCode === 302) && res.headers.location) {
          mirrorImageToCloudinary(res.headers.location).then(resolve);
          return;
        }
        if (res.statusCode !== 200) { resolve(imageUrl); return; }
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', async () => {
          const data = Buffer.concat(chunks);
          if (data.length < 100) { resolve(imageUrl); return; } // too small = error page
          const mt   = (res.headers['content-type'] || 'image/jpeg').split(';')[0].trim();
          const ext  = mt.includes('png') ? '.png' : mt.includes('gif') ? '.gif' : mt.includes('webp') ? '.webp' : '.jpg';
          const b2Url = await uploadToB2(data, mt, 'supplier' + ext);
          resolve(b2Url || imageUrl);
        });
        res.on('error', () => resolve(imageUrl));
      });
      req.on('error', () => resolve(imageUrl));
      req.on('timeout', () => { req.destroy(); resolve(imageUrl); });
    } catch(e) { resolve(imageUrl); }
  });
}

// -- Upload helper -------------------------------------------------------------
const MAX = { image:10*1024*1024, video:200*1024*1024, audio:50*1024*1024 };

function mimeKind(m) {
  if (m.startsWith('image/')) return 'image';
  if (m.startsWith('video/')) return 'video';
  if (m.startsWith('audio/')) return 'audio';
  return null;
}

function saveFile(file) {
  const ext  = path.extname(file.filename).toLowerCase() || '.bin';
  const name = crypto.randomUUID() + ext;
  fs.writeFileSync(path.join(UPLOAD_DIR, name), file.data);
  return { url:'/uploads/'+name, type:file.mimeType, name:file.filename };
}

async function processMedia(files) {
  const images=[], videos=[], audios=[], errors=[];
  for (const f of files) {
    if (!f.filename || !f.data || f.data.length === 0) continue;
    const kind = mimeKind(f.mimeType);
    if (!kind) { errors.push('Unsupported type ' + f.mimeType + ' for ' + f.filename); continue; }
    if (f.data.length > MAX[kind]) { errors.push(f.filename + ' exceeds ' + MAX[kind]/1024/1024 + 'MB limit'); continue; }

    // Upload to Backblaze B2 (permanent scalable storage)
    const b2Url = await uploadToB2(f.data, f.mimeType, f.filename);
    if (b2Url) {
      const entry = { url: b2Url, type: f.mimeType, name: f.filename };
      if (kind==='image') images.push(entry);
      else if (kind==='video') videos.push(entry);
      else audios.push(entry);
      console.log('[B2] uploaded ' + kind + ':', b2Url);
    } else {
      console.warn('[B2] upload failed for ' + f.filename);
      errors.push('Upload failed for ' + f.filename + ' - please try again');
    }
  }
  return { images, videos, audios, errors };
}

// -- Order Alert (Telegram + ntfy.sh) ----------------------------------------
// PRIMARY: Telegram Bot — instant, free, works on any phone
//   Setup: create bot via @BotFather → get token + chat_id → add to Render env
//   TELEGRAM_BOT_TOKEN = your bot token
//   TELEGRAM_CHAT_ID   = your personal chat id (can be comma-separated for 2 numbers)
// BACKUP: ntfy.sh push — install "ntfy" app, subscribe to: shophere-orders-9866
async function sendOrderSmsAlert(order) {
  const items = (order.items || []).slice(0, 3).map(i =>
    (i.name || '').substring(0, 25) + ' x' + (i.qty || 1)
  ).join(', ');

  const shortMsg =
    '🛒 *New Order ' + (order.id || '') + '*\n' +
    '👤 ' + (order.name || 'Unknown') + '  📞 ' + (order.phone || '-') + '\n' +
    '💰 Rs.' + (order.total || 0) + '  💳 ' + (order.payment || 'UPI').toUpperCase() + '\n' +
    '📦 ' + items +
    (order.city ? '\n📍 ' + order.city : '') +
    '\n🌐 shophere.in';

  const plainMsg = shortMsg.replace(/\*/g, '');
  const https = require('https');

  // ── 1. Telegram (primary — instant delivery) ─────────────────────────────
  const telegramPromises = (() => {
    const token   = process.env.TELEGRAM_BOT_TOKEN || '8710426686:AAG28Zuk8Y_ii0f3sqclIhIFeq78n9INH08';
    const chatIds = (process.env.TELEGRAM_CHAT_ID || '7739718937').split(',').map(s => s.trim()).filter(Boolean);
    return chatIds.map(chatId => new Promise((resolve) => {
      try {
        const postData = JSON.stringify({ chat_id: chatId, text: shortMsg, parse_mode: 'Markdown' });
        const req = https.request({
          hostname: 'api.telegram.org',
          path: '/bot' + token + '/sendMessage',
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(postData) }
        }, (res) => {
          let d = ''; res.on('data', c => d += c);
          res.on('end', () => { console.log('[TG] sent to ' + chatId + ':', d.substring(0, 60)); resolve(); });
        });
        req.on('error', (e) => { console.warn('[TG] failed:', e.message); resolve(); });
        req.write(postData); req.end();
      } catch(e) { console.warn('[TG] error:', e.message); resolve(); }
    }));
  })();

  // ── 2. ntfy.sh push notification (backup) ────────────────────────────────
  const ntfyPromise = new Promise((resolve) => {
    try {
      const body = Buffer.from(plainMsg, 'utf8');
      const req = https.request({
        hostname: 'ntfy.sh',
        path: '/shophere-orders-9866',
        method: 'POST',
        headers: {
          'Content-Type':   'text/plain',
          'Content-Length': body.length,
          'Title':          'New Order - ShopHere.in',
          'Priority':       'high',
          'Tags':           'shopping_cart'
        }
      }, (res) => { res.resume(); resolve(); });
      req.on('error', () => resolve());
      req.write(body); req.end();
      console.log('[ALERT] ntfy.sh push sent for order ' + order.id);
    } catch(e) { console.warn('[ALERT] ntfy error:', e.message); resolve(); }
  });

  // ── 3. Fast2SMS SMS (if FAST2SMS_API_KEY is set in env) ───────────────────
  const smsPromise = new Promise((resolve) => {
    try {
      const apiKey = process.env.FAST2SMS_API_KEY;
      if (!apiKey) return resolve();
      const smsText = 'New Order ' + (order.id||'') + ' Customer:' + (order.name||'Unknown') +
        ' Rs.' + (order.total||0) + ' Items:' + items + ' -ShopHere.in';
      const postData = JSON.stringify({ route:'q', numbers:'9866966904,7093217367', message: smsText, language:'english', flash:0 });
      const req = https.request({
        hostname:'www.fast2sms.com', path:'/dev/bulkV2', method:'POST',
        headers:{'authorization':apiKey,'Content-Type':'application/json','Content-Length':Buffer.byteLength(postData)}
      }, (res) => { let d=''; res.on('data',c=>d+=c); res.on('end',()=>{ console.log('[SMS]',d.substring(0,80)); resolve(); }); });
      req.on('error', (e) => { console.warn('[SMS] failed:',e.message); resolve(); });
      req.write(postData); req.end();
    } catch(e) { console.warn('[SMS] error:',e.message); resolve(); }
  });

  await Promise.all([...telegramPromises, ntfyPromise, smsPromise]);
}


// -- HTTP helpers --------------------------------------------------------------
function sendJSON(res, code, data) {
  const body = JSON.stringify(data);
  res.writeHead(code, { 'Content-Type':'application/json', 'Access-Control-Allow-Origin':'*' });
  res.end(body);
}

function readJSON(req) {
  return new Promise((resolve, reject) => {
    let b = '';
    req.on('data', c => b += c.toString());
    req.on('end', () => { try { resolve(b ? JSON.parse(b) : {}); } catch(e) { reject(e); } });
    req.on('error', reject);
  });
}

// -- Server --------------------------------------------------------------------
const CUSTOM_DOMAIN = process.env.CUSTOM_DOMAIN || 'shophere.in';

const server = http.createServer(async (req, res) => {
  // Redirect any onrender.com URL to the real domain -- 301 permanent so browsers never show render.com again
  const host = (req.headers.host || '').toLowerCase().split(':')[0];
if (false && host && host.endsWith('.onrender.com')) {
    const target = 'https://' + CUSTOM_DOMAIN + req.url;
    res.writeHead(301, { 'Location': target, 'Cache-Control': 'no-store, no-cache, must-revalidate' });
    return res.end();
  }

  const u  = new URL(req.url, `http://localhost:${PORT}`);
  const p  = u.pathname;
  const m  = req.method.toUpperCase();
  const sp = u.searchParams;

  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','GET,POST,PUT,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  if (m==='OPTIONS') { res.writeHead(204); return res.end(); }

  try {

    // -- VERSION CHECK ---------------------------------------------------------
    if (p === '/api/version') {
      return sendJSON(res, 200, { version: 'hardcoded-cloudinary-fix', deployed: new Date().toISOString() });
    }

    // -- AUTH ------------------------------------------------------------------
    if (p === '/api/login' && m === 'POST') {
      const body = await readJSON(req);
      const db = getDb();
      const s = await db.collection('settings').findOne({}, { projection: { _id: 0 } }) || {};
      if (body.username === s.adminUsername && body.password === s.adminPassword) {
        return sendJSON(res, 200, { success: true, isAdmin: true, message: 'Admin login successful' });
      }
      return sendJSON(res, 200, { success: false, isAdmin: false, message: 'Invalid credentials' });
    }

    // -- CUSTOMER LOGIN TRACKING -----------------------------------------------
    if (p === '/api/customer-login' && m === 'POST') {
      try {
        const body = await readJSON(req);
        if (!body.username) return sendJSON(res, 200, { ok: true });
        const db = getDb();
        const now = new Date().toISOString();
        const ip  = (req.headers['x-forwarded-for']||'').split(',')[0].trim() || req.socket?.remoteAddress || '';
        const ua  = (req.headers['user-agent']||'').substring(0, 150);
        // Upsert: update lastLogin, increment loginCount; insert if new
        await db.collection('customers').updateOne(
          { username: body.username },
          {
            $set:  { name: body.name || body.username, lastLogin: now, ip, ua },
            $inc:  { loginCount: 1 },
            $setOnInsert: { username: body.username, registeredAt: now }
          },
          { upsert: true }
        );
        return sendJSON(res, 200, { ok: true });
      } catch(e) { return sendJSON(res, 200, { ok: true }); }
    }

    // -- CUSTOMER REGISTER -----------------------------------------------------
    if (p === '/api/register' && m === 'POST') {      try {
        const body = await readJSON(req);
        if (!body.name || !body.username) return sendJSON(res, 400, { error: 'Name and username required' });
        const db = getDb();
        // Upsert — update if exists, insert if new (avoid duplicates)
        await db.collection('customers').updateOne(
          { username: body.username },
          { $set: {
              name:       body.name,
              username:   body.username,
              registeredAt: body.registeredAt || new Date().toISOString(),
              ip:         req.headers['x-forwarded-for']?.split(',')[0]?.trim() || req.socket?.remoteAddress || '',
              ua:         (req.headers['user-agent'] || '').substring(0, 150)
          }},
          { upsert: true }
        );
        return sendJSON(res, 200, { success: true });
      } catch(e) { return sendJSON(res, 500, { error: e.message }); }
    }

    // -- GET ALL CUSTOMERS (admin) ---------------------------------------------
    if (p === '/api/customers' && m === 'GET') {
      const db = getDb();
      const customers = await db.collection('customers')
        .find({}, { projection: { _id: 0 } })
        .sort({ registeredAt: -1 })
        .toArray();
      return sendJSON(res, 200, { customers });
    }

    // -- SETTINGS --------------------------------------------------------------
    if (p==='/api/settings' && m==='GET') {
      const db = getDb();
      const doc = await db.collection('settings').findOne({}, { projection: { _id: 0 } }) || {};
      return sendJSON(res, 200, doc);
    }

    if (p==='/api/settings' && m==='POST') {
      const ct = (req.headers['content-type']||'').toLowerCase();
      let fields={}, files=[];
      if (ct.includes('multipart/form-data')) {
        const r = await parseMultipart(req);
        fields=r.fields; files=r.files;
      } else {
        fields = await readJSON(req);
      }
      const KEYS = ['storeName','primaryColor','announcementBar','scrollingText','contactEmail','contactPhone','contactAddress','freeShippingThreshold','footerText','termsAndConditions','privacyPolicy','returnPolicy','faqText','adminUsername','adminPassword','pushToken','cloudName','uploadPreset','bannerSizeVal','bannerSizeUnit','bannerFit','bannerTextSize','bannerPos','bannerTextColor','colorAnnoText','colorAnnoBg','colorTopBarText','colorTopBarBg','colorProdName','colorProdPrice','colorProdBrand','colorHeading','colorBody','colorLink','colorFooterText','colorFooterHead','colorNavText','prodImgHeight','prodNameSize','prodPriceSize','prodCardBg','prodCardRadius','badgeNewBg','badgeDealBg','badgeHotBg','colorBg','colorBtnCart','colorBtnBuy','colorNavBg','colorFooterBg','font_heading','font_body','font_productName','font_productPrice','font_productBrand','font_navigation','font_footer','font_announcementBar','fontSize_heading','fontSize_body','fontSize_productName','fontSize_productPrice','fontSize_productBrand','fontSize_navigation','fontSize_footer','fontSize_announcementBar','fontWeight_heading','fontWeight_body','fontWeight_productName','fontWeight_productPrice','fontWeight_productBrand','fontWeight_navigation','fontWeight_footer','fontWeight_announcementBar','textColor_heading','textColor_body','textColor_productName','textColor_productPrice','textColor_productBrand','textColor_navigation','textColor_footer','textColor_announcementBar','visualOverrides','catBoxSettings'];
      const $set = {};
      KEYS.forEach(k => { if (fields[k] !== undefined) $set[k] = fields[k]; });
      const logo = files.find(f => f.fieldName==='logo' && f.data && f.data.length>0);
      if (logo) {
        const cloudUrl = await uploadToGitHub(logo.data, logo.mimeType, logo.filename);
        $set.logo = cloudUrl || saveFile(logo).url;
      }
      const db = getDb();
      const updated = await db.collection('settings').findOneAndUpdate(
        {},
        { $set },
        { upsert: true, returnDocument: 'after', projection: { _id: 0 } }
      );
      console.log('[SAVE] settings OK --', updated.storeName);
      // Reload Cloudinary config if updated
      if ($set.cloudName || $set.uploadPreset) await loadCloudinaryConfig();
      return sendJSON(res, 200, updated);
    }

    // -- PRODUCTS --------------------------------------------------------------
    if (p==='/api/products' && m==='GET') {
      const db = getDb();
      const cat=sp.get('category'), q=(sp.get('q')||'').toLowerCase();
      const sort=sp.get('sort'), badge=sp.get('badge');
      const minP=parseFloat(sp.get('minPrice')||0), maxP=parseFloat(sp.get('maxPrice')||Infinity);
      const minR=parseFloat(sp.get('minRating')||0), featured=sp.get('featured');
      const page=parseInt(sp.get('page')||1), limit=parseInt(sp.get('limit')||500);
      const isAdmin = sp.get('admin')==='true';
      let list = await db.collection('products').find({}, { projection: { _id: 0 } }).sort({ id: -1 }).toArray();
      // Hide products with no images from the store (but show in admin)
      if (!isAdmin) list = list.filter(x => x.images && x.images.length > 0);
      if (cat && cat!=='all') list=list.filter(x=>x.category===cat);
      if (q) list=list.filter(x=>(x.name+' '+x.brand+' '+x.category+' '+(x.description||'')).toLowerCase().includes(q));
      if (badge) list=list.filter(x=>x.badge===badge);
      if (minP>0) list=list.filter(x=>x.price>=minP);
      if (maxP<Infinity) list=list.filter(x=>x.price<=maxP);
      if (minR>0) list=list.filter(x=>x.rating>=minR);
      if (featured==='true') list=list.filter(x=>x.featured);
      if (sort==='price_asc') list.sort((a,b)=>a.price-b.price);
      else if (sort==='price_desc') list.sort((a,b)=>b.price-a.price);
      else if (sort==='rating') list.sort((a,b)=>b.rating-a.rating);
      const total=list.length, start=(page-1)*limit;
      return sendJSON(res,200,{products:list.slice(start,start+limit),total,page,pages:Math.ceil(total/limit)});
    }

    const pm = p.match(/^\/api\/products\/(\d+)$/);
    if (pm && m==='GET') {
      const db = getDb();
      const prod = await db.collection('products').findOne({ id: +pm[1] }, { projection: { _id: 0 } });
      if(!prod) return sendJSON(res,404,{error:'Not found'});
      const revDoc = await db.collection('reviews').findOne({ productId: pm[1] });
      return sendJSON(res,200,{...prod, reviewsList: (revDoc && revDoc.reviews) || []});
    }

    if (p==='/api/products' && m==='POST') {
      const {fields,files} = await parseMultipart(req);
      if (!fields.name || !fields.name.trim()) return sendJSON(res,400,{error:'Product name is required'});
      const media = await processMedia(files);
      const db = getDb();
      const cats = await db.collection('categories').find({}, { projection: { _id: 0 } }).toArray();
      const firstCat = cats.length > 0 ? cats[0].name : 'Electronics';
      const prod = {
        id: nextPid++, name:fields.name.trim(), brand:fields.brand||'',
        category:fields.category||firstCat,
        description:fields.description||'',
        price:parseFloat(fields.price)||0,
        originalPrice:parseFloat(fields.originalPrice)||parseFloat(fields.price)||0,
        stock:parseInt(fields.stock)||0, badge:fields.badge||'',
        featured:fields.featured==='true', rating:0, reviewCount:0,
        images:media.images, videos:media.videos, audios:media.audios,
      };
      await db.collection('products').insertOne(prod);
      const { _id, ...prodOut } = prod;
      console.log(`[SAVE] product "${prod.name}" -- images:${media.images.length} videos:${media.videos.length} audios:${media.audios.length}`);
      return sendJSON(res,201,{...prodOut, uploadErrors:media.errors});
    }

    if (pm && m==='PUT') {
      const db = getDb();
      const prev = await db.collection('products').findOne({ id: +pm[1] }, { projection: { _id: 0 } });
      if(!prev) return sendJSON(res,404,{error:'Not found'});
      const ct=(req.headers['content-type']||'').toLowerCase();
      let fields={}, files=[];
      if (ct.includes('multipart')) { const r=await parseMultipart(req); fields=r.fields; files=r.files; }
      else fields=await readJSON(req);
      const media = await processMedia(files);
      // Merge custom fields if present
      let mergedCustomFields = prev.customFields || {};
      if (fields.customFields) {
        try {
          const cf = typeof fields.customFields === 'string' ? JSON.parse(fields.customFields) : fields.customFields;
          mergedCustomFields = { ...mergedCustomFields, ...cf };
        } catch(e) {}
      }

        // If images array passed directly in JSON body (reorder / transfer), use it as-is
        let finalImages;
        if (!ct.includes('multipart') && Array.isArray(fields.images)) {
          finalImages = fields.images; // full replacement
        } else {
          finalImages = [...(prev.images||[]),...media.images];
        }
        // If videos/audios arrays passed directly in JSON body (delete), use as-is
        let finalVideos;
        if (!ct.includes('multipart') && Array.isArray(fields.videos)) {
          finalVideos = fields.videos; // full replacement (supports delete)
        } else {
          finalVideos = [...(prev.videos||[]),...media.videos];
        }
        let finalAudios;
        if (!ct.includes('multipart') && Array.isArray(fields.audios)) {
          finalAudios = fields.audios; // full replacement (supports delete)
        } else {
          finalAudios = [...(prev.audios||[]),...media.audios];
        }
        const updated={
        name:fields.name||prev.name, brand:fields.brand||prev.brand,
        category:fields.category||prev.category,
        description:fields.description!==undefined?fields.description:prev.description,
        price:fields.price!==undefined?parseFloat(fields.price):prev.price,
        originalPrice:fields.originalPrice!==undefined?parseFloat(fields.originalPrice):prev.originalPrice,
        stock:fields.stock!==undefined?parseInt(fields.stock):prev.stock,
        badge:fields.badge!==undefined?fields.badge:prev.badge,
        featured:fields.featured!==undefined?(fields.featured==='true'):prev.featured,
        images: finalImages,
        videos: finalVideos,
        audios: finalAudios,
        customFields: mergedCustomFields,
      };
      const result = await db.collection('products').findOneAndUpdate(
        { id: +pm[1] },
        { $set: updated },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
      return sendJSON(res,200,{...result, uploadErrors:media.errors});
    }

    if (pm && m==='DELETE') {
      const db = getDb();
      await db.collection('products').deleteOne({ id: +pm[1] });
      return sendJSON(res,200,{deleted:true});
    }

    // remove single media
    const pmd=p.match(/^\/api\/products\/(\d+)\/media$/);
    if(pmd && m==='DELETE'){
      const body=await readJSON(req);
      const db = getDb();
      const prod = await db.collection('products').findOne({ id: +pmd[1] });
      if(!prod) return sendJSON(res,404,{error:'Not found'});
      const result = await db.collection('products').findOneAndUpdate(
        { id: +pmd[1] },
        { $pull: { images: { url: body.url }, videos: { url: body.url }, audios: { url: body.url } } },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
      return sendJSON(res,200,result);
    }

    // -- RAZORPAY PAYMENT GATEWAY --------------------------------------------
    const RZP_KEY_ID     = process.env.RAZORPAY_KEY_ID     || 'rzp_test_placeholder';
    const RZP_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || 'placeholder';

    // Create Razorpay order
    if (p==='/api/razorpay/order' && m==='POST') {
      const body = await readJSON(req);
      const amountPaise = Math.round(Number(body.amount||0) * 100); // Razorpay uses paise
      const orderId = 'rzp_' + Date.now();
      const https = require('https');
      const payload = JSON.stringify({
        amount:   amountPaise,
        currency: 'INR',
        receipt:  orderId,
        notes:    { customerName: body.customerName||'', customerPhone: body.customerPhone||'' }
      });
      const auth = Buffer.from(`${RZP_KEY_ID}:${RZP_KEY_SECRET}`).toString('base64');
      const rzpResult = await new Promise((resolve, reject) => {
        const req2 = https.request({
          hostname: 'api.razorpay.com',
          port: 443, method: 'POST', path: '/v1/orders',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Basic ${auth}`,
            'Content-Length': Buffer.byteLength(payload)
          }
        }, (res2) => {
          let d = ''; res2.on('data', c => d += c);
          res2.on('end', () => { try { resolve(JSON.parse(d)); } catch(e) { reject(e); } });
        });
        req2.on('error', reject);
        req2.write(payload); req2.end();
      });
      if (rzpResult.error) {
        console.error('[RAZORPAY] Error:', JSON.stringify(rzpResult.error));
        return sendJSON(res, 400, { error: rzpResult.error.description || 'Razorpay order creation failed' });
      }
      console.log('[RAZORPAY] Order created:', rzpResult.id);
      return sendJSON(res, 200, {
        orderId:   rzpResult.id,
        amount:    rzpResult.amount,
        currency:  rzpResult.currency,
        keyId:     RZP_KEY_ID
      });
    }

    // Verify Razorpay payment (signature check)
    if (p==='/api/razorpay/verify' && m==='POST') {
      const body = await readJSON(req);
      const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body;
      const crypto2 = require('crypto');
      const expectedSig = crypto2
        .createHmac('sha256', RZP_KEY_SECRET)
        .update(`${razorpay_order_id}|${razorpay_payment_id}`)
        .digest('hex');
      if (expectedSig === razorpay_signature) {
        console.log('[RAZORPAY] Payment verified:', razorpay_payment_id);
        return sendJSON(res, 200, { success: true, paymentId: razorpay_payment_id });
      }
      console.error('[RAZORPAY] Signature mismatch!');
      return sendJSON(res, 400, { success: false, error: 'Payment verification failed' });
    }

    // -- ORDERS ----------------------------------------------------------------
    if (p==='/api/orders' && m==='GET') {
      const db = getDb();
      const filter = {};
      const st=sp.get('status');
      if(st && st!=='all') filter.status = st;
      const list = await db.collection('orders').find(filter, { projection: { _id: 0 } }).sort({ date: -1 }).toArray();
      return sendJSON(res,200,list);
    }
    if (p==='/api/orders' && m==='POST') {
      const body=await readJSON(req);
      const db = getDb();
      // Decrement stock for each item
      for(const item of (body.items||[])){
        const pr = await db.collection('products').findOne({ id: item.id });
        if(pr) {
          const newStock = Math.max(0, pr.stock - (item.qty||1));
          await db.collection('products').updateOne({ id: item.id }, { $set: { stock: newStock } });
        }
      }
      const order={id:'ORD'+String(nextOid++).padStart(6,'0'),items:body.items||[],
        total:body.total||0,name:body.name||'',phone:body.phone||'',email:body.email||'',
        address:body.address||'',city:body.city||'',state:body.state||'',
        pin:body.pin||'',payment:body.payment||'cod',paymentDetail:body.paymentDetail||'',
        status:body.status||'Processing',
        notes:body.notes||'',manual:body.manual||false,
        date:body.date||new Date().toISOString()};
      await db.collection('orders').insertOne(order);
      // Send SMS alert to owner
      sendOrderSmsAlert(order).catch(() => {});
      const { _id, ...orderOut } = order;
      return sendJSON(res,201,orderOut);
    }
    const om=p.match(/^\/api\/orders\/(\w+)$/);
    if(om && m==='DELETE'){
      const db = getDb();
      const r = await db.collection('orders').deleteOne({ id: om[1] });
      if(!r.deletedCount) return sendJSON(res,404,{error:'Order not found'});
      return sendJSON(res,200,{deleted:true});
    }
    if(om && m==='PUT'){
      const body=await readJSON(req);
      const db = getDb();
      const result = await db.collection('orders').findOneAndUpdate(
        { id: om[1] },
        { $set: body },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
      if(!result) return sendJSON(res,404,{error:'Not found'});
      return sendJSON(res,200,result);
    }

    // -- REVIEWS ---------------------------------------------------------------
    const rm=p.match(/^\/api\/reviews\/(\d+)$/);
    if(rm && m==='GET') {
      const db = getDb();
      const doc = await db.collection('reviews').findOne({ productId: rm[1] });
      return sendJSON(res,200,(doc && doc.reviews) || []);
    }
    if(rm && m==='POST'){
      const body=await readJSON(req);
      const pid=rm[1];
      const db = getDb();

      // Bulk save: { reviews: [...] } — from admin or push extension
      if (Array.isArray(body.reviews)) {
        const reviews = body.reviews.map(r => ({
          id:       Date.now() + Math.random(),
          name:     (r.name || 'Customer').trim(),
          rating:   Math.min(5, Math.max(1, parseFloat(r.rating) || 5)),
          text:     (r.comment || r.text || '').trim(),
          date:     r.date || new Date().toISOString(),
          verified: r.verified || false,
          source:   r.source || ''
        })).filter(r => r.text);

        // Merge with existing reviews (don't duplicate)
        const existing = await db.collection('reviews').findOne({ productId: pid });
        const existingRevs = (existing && existing.reviews) || [];
        const merged = [...reviews, ...existingRevs].slice(0, 100);

        await db.collection('reviews').updateOne(
          { productId: pid },
          { $set: { productId: pid, reviews: merged, updatedAt: new Date().toISOString() } },
          { upsert: true }
        );

        // Update product rating
        if (merged.length > 0) {
          const avgRating = Math.round((merged.reduce((s,r)=>s+(r.rating||0),0)/merged.length)*10)/10;
          await db.collection('products').updateOne({ id: +pid }, { $set: { rating: avgRating, reviewCount: merged.length } });
        }

        console.log(`[REVIEWS] saved ${reviews.length} reviews for product ${pid}`);
        return sendJSON(res, 201, { ok: true, saved: reviews.length, total: merged.length });
      }

      // Single review: { name, text, rating } — from customer on website
      if(!body.name||!body.text) return sendJSON(res,400,{error:'Name and text required'});
      const rev={id:Date.now(),name:body.name,rating:Math.min(5,Math.max(1,parseInt(body.rating)||5)),text:body.text,date:new Date().toISOString()};
      const revResult = await db.collection('reviews').findOneAndUpdate(
        { productId: pid },
        { $push: { reviews: { $each: [rev], $position: 0 } } },
        { upsert: true, returnDocument: 'after' }
      );
      const allRevs = (revResult && revResult.reviews) || [rev];
      const newRating = Math.round((allRevs.reduce((s,r)=>s+r.rating,0)/allRevs.length)*10)/10;
      const newCount = allRevs.length;
      await db.collection('products').updateOne({ id: +pid }, { $set: { rating: newRating, reviewCount: newCount } });
      return sendJSON(res,201,rev);
    }

    // -- BANNERS ---------------------------------------------------------------
    if(p==='/api/banners' && m==='GET') {
      const db = getDb();
      const list = await db.collection('banners').find({}, { projection: { _id: 0 } }).sort({ id: -1 }).toArray();
      return sendJSON(res,200,list);
    }
    if(p==='/api/banners' && m==='POST'){
      const ct=(req.headers['content-type']||'').toLowerCase();
      let fields={},files=[];
      if(ct.includes('multipart')){const r=await parseMultipart(req);fields=r.fields;files=r.files;}
      else fields=await readJSON(req);
      const banner={id:nextBid++,
        bgGradient:fields.bgGradient||'linear-gradient(135deg,#1e293b,#f97316)',
        bgImage:'',
        headline:  fields.headline  ||'',
        subtitle:  fields.subtitle  ||'',
        ctaLabel:  fields.ctaLabel  ||'Shop Now',
        ctaUrl:    fields.ctaUrl    ||'#',
        active:    fields.active !== 'false',
        // Per-banner display settings
        displayMode:   fields.displayMode   ||'slider',   // slider | grid
        widthPct:      fields.widthPct      ||'100',      // % of row width when in grid mode
        bannerHeight:  fields.bannerHeight  ||'',         // px height override
        textSize:      fields.textSize      ||'large',
        textColor:     fields.textColor     ||'#ffffff',
        textPosition:  fields.textPosition  ||'center',
        animation:     fields.animation     ||'',         // fade-in, slide-up, pulse, bounce
        objectFit:     fields.objectFit     ||'contain',  // contain | cover
        bgVideo:       fields.bgVideo        ||'',
        bgAudio:       fields.bgAudio        ||'',
        videoMuted:    fields.videoMuted !== 'false',
      };
      const bg=files.find(f=>f.fieldName==='bgImage'&&f.data&&f.data.length>0);
      if(bg) {
        const cloudUrl = await uploadToGitHub(bg.data, bg.mimeType, bg.filename);
        if(cloudUrl) {
          banner.bgImage = cloudUrl;
        } else {
          // Don't save locally - it will disappear on restart
          console.warn('[BANNER] Image upload to Cloudinary failed - not saving');
        }
      } else if(fields.bgImageUrl && fields.bgImageUrl.startsWith('http')) {
        // Use pasted image URL directly
        banner.bgImage = fields.bgImageUrl;
      }
      // Handle banner video upload - upload to GitHub (supports video)
      const bv = files.find(f=>f.fieldName==='bannerVideo'&&f.data&&f.data.length>0);
      if(bv) {
        const cloudVideoUrl = await uploadToGitHub(bv.data, bv.mimeType||'video/mp4', bv.filename);
        if(cloudVideoUrl) {
          banner.bgVideo = cloudVideoUrl;
          console.log('[BANNER] Video uploaded to GitHub:', cloudVideoUrl);
        } else {
          console.warn('[BANNER] Video upload to GitHub failed - not saving locally');
        }
      } else if(fields.bgVideo && fields.bgVideo.trim() && fields.bgVideo.trim() !== 'NONE') {
        banner.bgVideo = fields.bgVideo.trim();
      }
      // Handle banner audio upload
      const ba = files.find(f=>f.fieldName==='bannerAudio'&&f.data&&f.data.length>0);
      if(ba) {
        banner.bgAudio = saveFile(ba).url;
      } else if(fields.bgAudio && fields.bgAudio.trim()) {
        banner.bgAudio = fields.bgAudio.trim();
      }
      if(fields.videoMuted !== undefined) banner.videoMuted = fields.videoMuted !== 'false';
      const db = getDb();
      await db.collection('banners').insertOne(banner);
      const { _id, ...bannerOut } = banner;
      return sendJSON(res,201,bannerOut);
    }
    const bm2=p.match(/^\/api\/banners\/(\d+)$/);
    if(bm2&&m==='PUT'){
      const body=await readJSON(req);
      const db = getDb();
      const result = await db.collection('banners').findOneAndUpdate(
        { id: +bm2[1] },
        { $set: body },
        { returnDocument: 'after', projection: { _id: 0 } }
      );
      return sendJSON(res,200,result||{});
    }
    if(bm2&&m==='DELETE'){
      const db = getDb();
      await db.collection('banners').deleteOne({ id: +bm2[1] });
      return sendJSON(res,200,{deleted:true});
    }

    // -- CATEGORIES ------------------------------------------------------------
    if(p==='/api/categories'&&m==='GET') {
      const db = getDb();
      const docs = await db.collection('categories').find({}, { projection: { _id: 0 } }).toArray();
      return sendJSON(res,200,docs.map(d=>d.name));
    }
    if(p==='/api/categories'&&m==='POST'){
      const{name}=await readJSON(req);const n=(name||'').trim();
      if(!n) return sendJSON(res,400,{error:'Name required'});
      const db = getDb();
      const existing = await db.collection('categories').findOne({ name: { $regex: new RegExp('^'+n+'$','i') } });
      if(existing) return sendJSON(res,409,{error:'Already exists'});
      await db.collection('categories').insertOne({ name: n });
      return sendJSON(res,201,{name:n});
    }
    const cm=p.match(/^\/api\/categories\/(\d+)$/);
    if(cm&&m==='PUT'){
      const body=await readJSON(req);
      const i=+cm[1];
      const nn=(body.name||'').trim();
      if(!nn) return sendJSON(res,400,{error:'Invalid'});
      const db = getDb();
      const allCats = await db.collection('categories').find({}, { projection: { _id: 0 } }).toArray();
      const old = allCats[i] && allCats[i].name;
      if(!old) return sendJSON(res,400,{error:'Invalid'});
      const dup = allCats.find((c,j)=>j!==i&&c.name.toLowerCase()===nn.toLowerCase());
      if(dup) return sendJSON(res,409,{error:'Already exists'});
      await db.collection('categories').updateOne({ name: old }, { $set: { name: nn } });
      await db.collection('products').updateMany({ category: old }, { $set: { category: nn } });
      return sendJSON(res,200,{name:nn});
    }
    if(cm&&m==='DELETE'){
      const i=+cm[1];
      const db = getDb();
      const allCats = await db.collection('categories').find({}, { projection: { _id: 0 } }).toArray();
      const nm = allCats[i] && allCats[i].name;
      if(!nm) return sendJSON(res,404,{error:'Not found'});
      const uncatExists = await db.collection('categories').findOne({ name: 'Uncategorised' });
      if(!uncatExists) await db.collection('categories').insertOne({ name: 'Uncategorised' });
      await db.collection('products').updateMany({ category: nm }, { $set: { category: 'Uncategorised' } });
      await db.collection('categories').deleteOne({ name: nm });
      return sendJSON(res,200,{deleted:true});
    }

    // -- DISCOUNTS -------------------------------------------------------------
    if(p==='/api/discounts' && m==='GET') {
      const db = getDb();
      const docs = await db.collection('discounts').find({}).sort({ createdAt: -1 }).toArray();
      return sendJSON(res, 200, docs.map(({_id,...d})=>({...d, id:_id.toString(), _id:_id.toString()})));
    }
    if(p==='/api/discounts' && m==='POST') {
      const body = await readJSON(req);
      const db = getDb();
      const exists = await db.collection('discounts').findOne({ code: body.code });
      if (exists) return sendJSON(res, 409, { error: 'Code already exists' });
      const doc = { ...body, usedCount: 0, createdAt: new Date().toISOString() };
      const result = await db.collection('discounts').insertOne(doc);
      return sendJSON(res, 201, { ...doc, id: result.insertedId.toString() });
    }
    if(p==='/api/discounts/validate' && m==='POST') {
      const body = await readJSON(req);
      const db = getDb();
      const d = await db.collection('discounts').findOne({ code: (body.code||'').toUpperCase() });
      if (!d) return sendJSON(res, 404, { error: 'Invalid coupon code' });
      if (!d.active) return sendJSON(res, 400, { error: 'This coupon is inactive' });
      if (d.expiry && new Date(d.expiry) < new Date()) return sendJSON(res, 400, { error: 'Coupon has expired' });
      if (d.maxUses > 0 && d.usedCount >= d.maxUses) return sendJSON(res, 400, { error: 'Coupon usage limit reached' });
      if (d.minOrder > 0 && (body.orderTotal||0) < d.minOrder) return sendJSON(res, 400, { error: `Min order Rs.${d.minOrder} required` });
      return sendJSON(res, 200, { valid: true, type: d.type, value: d.value, code: d.code });
    }
    const discid = p.match(/^\/api\/discounts\/([a-f0-9]{24})$/);
    if(discid && m==='PUT') {
      const body = await readJSON(req);
      const db = getDb();
      const { ObjectId } = require('mongodb');
      try { await db.collection('discounts').updateOne({ _id: new ObjectId(discid[1]) }, { $set: body }); return sendJSON(res, 200, { ok:true }); }
      catch(e) { return sendJSON(res, 400, { error: e.message }); }
    }
    if(discid && m==='DELETE') {
      const db = getDb();
      const { ObjectId } = require('mongodb');
      try { await db.collection('discounts').deleteOne({ _id: new ObjectId(discid[1]) }); return sendJSON(res, 200, { deleted:true }); }
      catch(e) { return sendJSON(res, 400, { error: e.message }); }
    }

    // -- B2 IMAGE PROXY -- serves private B2 images to customers ----------------
    // GET /api/b2img/uploads/filename.jpg
    if (p.startsWith('/api/b2img/') && m === 'GET') {
      try {
        const filePath = p.replace('/api/b2img/', '');
        const auth = await getB2Auth();
        const dlHost = new URL(auth.downloadUrl).hostname;
        const https2 = require('https');
        const b2req = https2.get({
          hostname: dlHost,
          path: `/file/${B2_BUCKET_NAME}/${filePath}`,
          headers: { 'Authorization': auth.token }
        }, (b2res) => {
          if (b2res.statusCode === 200) {
            const ct = b2res.headers['content-type'] || 'image/jpeg';
            res.writeHead(200, {
              'Content-Type': ct,
              'Cache-Control': 'public, max-age=86400',
              'Access-Control-Allow-Origin': '*'
            });
            b2res.pipe(res);
          } else {
            res.writeHead(b2res.statusCode); res.end();
          }
        });
        b2req.on('error', () => { res.writeHead(500); res.end(); });
        return;
      } catch(e) {
        res.writeHead(500); res.end();
        return;
      }
    }

    // -- CLEAN BOT VISITS -- delete all Unknown/Cloudflare bot visits ------------
    if (p === '/api/analytics/clean-bots' && m === 'POST') {
      const db = getDb();
      const result = await db.collection('visits').deleteMany({
        $or: [
          { tz: { $in: ['', null] } },
          { ip: { $regex: '^2a06:98c0' } },
          { ip: { $regex: '^2606:4700' } },
          { country: 'Unknown', city: 'Unknown', tz: '' }
        ]
      });
      console.log(`[CLEAN-BOTS] deleted ${result.deletedCount} bot visits`);
      return sendJSON(res, 200, { ok: true, deleted: result.deletedCount });
    }

    // -- DELETE ALL BROKEN IMAGES (old Cloudinary) --------------------------------
    // POST /api/clear-broken-images -- removes all broken cloudinary image URLs
    if (p === '/api/clear-broken-images' && m === 'POST') {
      const db = getDb();
      const all = await db.collection('products').find({}, { projection: { _id:1, id:1, images:1, videos:1 } }).toArray();
      let fixed = 0;
      for (const prod of all) {
        const cleanImages = (prod.images||[]).filter(img =>
          img.url && !img.url.includes('cloudinary.com') && !img.url.includes('res.cloudinary')
        );
        const cleanVideos = (prod.videos||[]).filter(v =>
          v.url && !v.url.includes('cloudinary.com') && !v.url.includes('res.cloudinary')
        );
        const imgChanged = cleanImages.length !== (prod.images||[]).length;
        const vidChanged = cleanVideos.length !== (prod.videos||[]).length;
        if (imgChanged || vidChanged) {
          await db.collection('products').updateOne(
            { _id: prod._id },
            { $set: { images: cleanImages, videos: cleanVideos } }
          );
          fixed++;
        }
      }
      console.log(`[CLEAR-BROKEN] removed broken images from ${fixed} products`);
      return sendJSON(res, 200, { ok: true, fixed, total: all.length });
    }

    // -- TEST B2 UPLOAD -------------------------------------------------------
    if (p === '/api/test-b2' && m === 'GET') {
      try {
        const testData = Buffer.from('B2 test from shophere.in ' + Date.now());
        const url = await uploadToB2(testData, 'text/plain', 'test.txt');
        return sendJSON(res, 200, { ok: !!url, url: url || null });
      } catch(e) {
        return sendJSON(res, 500, { ok: false, error: e.message });
      }
    }

    // -- MIGRATE OLD CLOUDINARY IMAGES (wzaxevft → cwkwp9e) --------------------
    if (p === '/api/migrate-cloudinary' && m === 'POST') {
      // Start migration in background, return immediately to avoid timeout
      const db = getDb();
      const jobId = 'mig_' + Date.now();

      // Initialize status
      await db.collection('migration_status').updateOne(
        { jobId },
        { $set: { jobId, status: 'running', fixed: 0, skipped: 0, errors: 0, total: 0, startedAt: new Date().toISOString() } },
        { upsert: true }
      );

      // Run migration in background (don't await)
      (async () => {
        // Downloads old Cloudinary image and re-uploads to GitHub
        async function uploadUrlToGitHub(sourceUrl) {
          return new Promise((resolve) => {
            try {
              const https = require('https');
              const http2 = require('http');
              const client = sourceUrl.startsWith('https') ? https : http2;
              const req = client.get(sourceUrl, { headers: { 'User-Agent': 'shophere-migrate' }, timeout: 20000 }, (res2) => {
                if (res2.statusCode !== 200) { resolve(null); return; }
                const chunks = [];
                res2.on('data', c => chunks.push(c));
                res2.on('end', async () => {
                  const data = Buffer.concat(chunks);
                  const mime = (res2.headers['content-type'] || 'image/jpeg').split(';')[0].trim();
                  const ext  = mime.includes('png') ? '.png' : mime.includes('gif') ? '.gif' : mime.includes('webp') ? '.webp' : mime.includes('video') ? '.mp4' : '.jpg';
                  const url  = await uploadToGitHub(data, mime, 'migrated' + ext);
                  resolve(url);
                });
                res2.on('error', () => resolve(null));
              });
              req.on('error', () => resolve(null));
              req.on('timeout', () => { req.destroy(); resolve(null); });
            } catch(e) { resolve(null); }
          });
        }

        let fixed = 0, skipped = 0, errors = 0;
        const all = await db.collection('products').find({}, { projection: { id:1, name:1, images:1, videos:1 } }).toArray();
        await db.collection('migration_status').updateOne({ jobId }, { $set: { total: all.length } });

        for (const prod of all) {
          const hasOld = (prod.images||[]).some(img => img.url && img.url.includes('wzaxevft')) ||
                         (prod.videos||[]).some(v  => v.url  && v.url.includes('wzaxevft'));
          if (!hasOld) { skipped++; continue; }

          const newImages = [...(prod.images||[])];
          const newVideos = [...(prod.videos||[])];
          let changed = false;

          for (let i = 0; i < newImages.length; i++) {
            if (!newImages[i].url || !newImages[i].url.includes('wzaxevft')) continue;
            const newUrl = await uploadUrlToGitHub(newImages[i].url);
            if (newUrl) { newImages[i] = { ...newImages[i], url: newUrl }; changed = true; }
            else errors++;
            await new Promise(r => setTimeout(r, 300));
          }

          for (let i = 0; i < newVideos.length; i++) {
            if (!newVideos[i].url || !newVideos[i].url.includes('wzaxevft')) continue;
            const newUrl = await uploadUrlToGitHub(newVideos[i].url);
            if (newUrl) { newVideos[i] = { ...newVideos[i], url: newUrl }; changed = true; }
            else errors++;
            await new Promise(r => setTimeout(r, 600));
          }

          if (changed) {
            await db.collection('products').updateOne({ _id: prod._id }, { $set: { images: newImages, videos: newVideos } });
            fixed++;
          } else { skipped++; }

          // Update progress every 5 products
          if ((fixed + skipped) % 5 === 0) {
            await db.collection('migration_status').updateOne({ jobId }, { $set: { fixed, skipped, errors } });
          }
        }
        await db.collection('migration_status').updateOne({ jobId }, { $set: { status: 'done', fixed, skipped, errors, finishedAt: new Date().toISOString() } });
        console.log(`[MIGRATE] done: fixed=${fixed} skipped=${skipped} errors=${errors}`);
      })().catch(e => {
        db.collection('migration_status').updateOne({ jobId }, { $set: { status: 'error', error: e.message } });
      });

      // Return immediately with job ID
      return sendJSON(res, 200, { started: true, jobId, message: 'Migration running in background. Check /api/migrate-status for progress.' });
    }

    // -- GET MIGRATION STATUS --------------------------------------------------
    if (p === '/api/migrate-status' && m === 'GET') {
      const db = getDb();
      const status = await db.collection('migration_status').findOne({}, { sort: { startedAt: -1 }, projection: { _id: 0 } });
      return sendJSON(res, 200, status || { status: 'none' });
    }

    // -- REPAIR IMAGES -- re-mirror broken URLs through Cloudinary ----------------
    if (p === '/api/repair-images' && m === 'POST') {
      const db   = getDb();
      const all  = await db.collection('products').find({}, { projection: { id:1, name:1, images:1 } }).toArray();
      let fixed = 0, skipped = 0;
      const results = [];

      for (const prod of all) {
        if (!prod.images || !prod.images.length) { skipped++; continue; }

        const needsFix = prod.images.some(img =>
          img.url && !img.url.includes('cloudinary.com') && img.url.startsWith('http')
        );
        if (!needsFix) { skipped++; continue; }

        const newImages = [];
        for (const img of prod.images) {
          if (!img.url) continue;
          // Already on Cloudinary -- keep
          if (img.url.includes('cloudinary.com')) { newImages.push(img); continue; }
          // Dead local /uploads/ path -- skip but DON'T remove (can't recover anyway)
          if (img.url.startsWith('/uploads/')) { continue; }
          // External URL -- try mirror, ALWAYS keep original if mirror fails
          try {
            const cloudUrl = await mirrorImageToCloudinary(img.url);
            newImages.push({ ...img, url: cloudUrl }); // cloudUrl is always set (falls back to original)
          } catch(e) {
            newImages.push(img); // keep original on any error
          }
        }

        // Only update if we actually changed something
        if (JSON.stringify(newImages) !== JSON.stringify(prod.images)) {
          await db.collection('products').updateOne(
            { _id: prod._id },
            { $set: { images: newImages } }
          );
          fixed++;
          results.push({ id: prod.id, name: prod.name, imageCount: newImages.length });
        } else {
          skipped++;
        }
      }

      console.log(`[REPAIR] done -- fixed:${fixed} skipped:${skipped}`);
      return sendJSON(res, 200, { fixed, skipped, results: results.slice(0, 50) });
    }

    // -- MIGRATE BANNER VIDEOS to Cloudinary ------------------------------------
    if (p === '/api/migrate-banner-videos' && m === 'POST') {
      const db = getDb();
      const bans = await db.collection('banners').find({ bgVideo: { $regex: '^/uploads/' } }).toArray();
      let fixed = 0;
      const results = [];
      for (const ban of bans) {
        try {
          const localPath = path.join(BASE_DIR, ban.bgVideo);
          if (!fs.existsSync(localPath)) {
            results.push({ id: ban.id, status: 'file_missing', url: ban.bgVideo });
            continue;
          }
          const fileData = fs.readFileSync(localPath);
          const cloudUrl = await uploadToCloudinary(fileData, 'video/mp4', path.basename(localPath));
          if (cloudUrl) {
            await db.collection('banners').updateOne({ _id: ban._id }, { $set: { bgVideo: cloudUrl } });
            fixed++;
            results.push({ id: ban.id, status: 'migrated', url: cloudUrl });
            console.log('[MIGRATE-BANNER] migrated banner', ban.id, '->', cloudUrl);
          } else {
            results.push({ id: ban.id, status: 'cloudinary_failed', url: ban.bgVideo });
          }
        } catch(e) {
          results.push({ id: ban.id, status: 'error: ' + e.message });
        }
      }
      return sendJSON(res, 200, { total: bans.length, fixed, results });
    }

    // -- CLEAR BROKEN VIDEOS -- remove /uploads/ video URLs from products -----
    if (p === '/api/clear-broken-videos' && m === 'POST') {
      const db = getDb();
      const all = await db.collection('products').find(
        { 'videos.url': { $regex: '^/uploads/' } },
        { projection: { id:1, name:1, videos:1, audios:1 } }
      ).toArray();
      let fixed = 0;
      for (const prod of all) {
        const goodVideos = (prod.videos||[]).filter(v => v.url && !v.url.startsWith('/uploads/'));
        const goodAudios = (prod.audios||[]).filter(a => a.url && !a.url.startsWith('/uploads/'));
        await db.collection('products').updateOne(
          { _id: prod._id },
          { $set: { videos: goodVideos, audios: goodAudios } }
        );
        fixed++;
      }
      console.log('[CLEAR-VIDEOS] cleared ' + fixed + ' products');
      return sendJSON(res, 200, { fixed, message: 'Cleared broken video URLs from ' + fixed + ' products' });
    }

    // -- REPAIR VIDEOS -- upload local /uploads/ videos to Cloudinary ---------
    if (p === '/api/repair-videos' && m === 'POST') {
      const db  = getDb();
      const all = await db.collection('products').find({}, { projection: { id:1, name:1, videos:1, audios:1 } }).toArray();
      let fixed = 0, skipped = 0;
      const results = [];

      for (const prod of all) {
        let changed = false;

        // Fix videos
        const newVideos = [];
        for (const v of (prod.videos || [])) {
          if (!v.url) continue;
          if (v.url.includes('cloudinary.com')) { newVideos.push(v); continue; }
          if (v.url.startsWith('/uploads/')) {
            // Try to read local file and upload to GitHub
            try {
              const localPath = path.join(BASE_DIR, v.url);
              if (fs.existsSync(localPath)) {
                const fileData = fs.readFileSync(localPath);
                const cloudUrl = await uploadToGitHub(fileData, v.type || 'video/mp4', v.name || 'video.mp4');
                if (cloudUrl) {
                  newVideos.push({ ...v, url: cloudUrl });
                  changed = true;
                  console.log('[REPAIR-VIDEO] uploaded:', cloudUrl);
                  continue;
                }
              }
            } catch(e) { console.warn('[REPAIR-VIDEO] failed:', e.message); }
            // Keep original if upload fails
            newVideos.push(v);
          } else {
            newVideos.push(v);
          }
        }

        // Fix audios
        const newAudios = [];
        for (const a of (prod.audios || [])) {
          if (!a.url) continue;
          if (a.url.includes('cloudinary.com')) { newAudios.push(a); continue; }
          if (a.url.startsWith('/uploads/')) {
            try {
              const localPath = path.join(BASE_DIR, a.url);
              if (fs.existsSync(localPath)) {
                const fileData = fs.readFileSync(localPath);
                const cloudUrl = await uploadToGitHub(fileData, a.type || 'audio/mpeg', a.name || 'audio.mp3');
                if (cloudUrl) {
                  newAudios.push({ ...a, url: cloudUrl });
                  changed = true;
                  continue;
                }
              }
            } catch(e) { console.warn('[REPAIR-AUDIO] failed:', e.message); }
            newAudios.push(a);
          } else {
            newAudios.push(a);
          }
        }

        if (changed) {
          await db.collection('products').updateOne(
            { _id: prod._id },
            { $set: { videos: newVideos, audios: newAudios } }
          );
          fixed++;
          results.push({ id: prod.id, name: (prod.name||'').substring(0,30), videos: newVideos.length, audios: newAudios.length });
        } else {
          skipped++;
        }
      }

      console.log('[REPAIR-VIDEOS] done -- fixed:' + fixed + ' skipped:' + skipped);
      return sendJSON(res, 200, { fixed, skipped, results: results.slice(0, 100) });
    }

    // -- PUSH PRODUCT (from Chrome extension) ---------------------------------
    if (p === '/api/push-product' && m === 'POST') {
      const body = await readJSON(req);

      // Token check -- if a push token is configured in settings, verify it
      const db      = getDb();
      const settings = await db.collection('settings').findOne({}, { projection: { pushToken: 1 } }) || {};
      if (settings.pushToken && settings.pushToken.trim()) {
        if (body.pushToken !== settings.pushToken) {
          return sendJSON(res, 401, { error: 'Invalid push token. Check your extension settings.' });
        }
      }

      const name = (body.name || '').trim();
      if (!name)  return sendJSON(res, 400, { error: 'Product name is required' });
      const price = parseFloat(body.price) || 0;
      if (!price) return sendJSON(res, 400, { error: 'Price is required' });

      // Auto-create category if new
      const cat = (body.category || 'Imported').trim();
      const catExists = await db.collection('categories').findOne({ name: cat });
      if (!catExists) await db.collection('categories').insertOne({ name: cat });

      // Build images array from URLs -- mirror through Cloudinary to avoid hotlink blocking
      const imageUrls = Array.isArray(body.imageUrls) ? body.imageUrls : [];
      const images = [];
      for (const url of imageUrls.slice(0, 20)) {
        const finalUrl = await mirrorImageToCloudinary(url);
        images.push({ url: finalUrl, type: 'image/jpeg', name: 'pushed' });
      }

      // Build reviews array from pushed reviews
      const pushedReviews = Array.isArray(body.reviews) ? body.reviews : [];
      const reviews = pushedReviews.slice(0, 50).map(r => ({
        name:    (r.name || r.reviewer || 'Customer').trim(),
        rating:  Math.min(5, Math.max(1, parseFloat(r.rating) || 5)),
        comment: (r.comment || r.text || r.review || r.opinion || '').trim(),
        date:    r.date || new Date().toISOString().split('T')[0],
        verified: r.verified || false,
        source:  (body.sourceSite || '').trim()
      })).filter(r => r.comment);

      // Calculate average rating from pushed reviews or use provided rating
      const pushedRating = parseFloat(body.rating) || 0;
      const avgRating = pushedRating > 0 ? pushedRating :
        reviews.length > 0 ? parseFloat((reviews.reduce((s,r) => s + r.rating, 0) / reviews.length).toFixed(1)) : 0;

      const prod = {
        id:            nextPid++,
        name,
        brand:         (body.brand || '').trim() || 'Unknown',
        category:      cat,
        description:   (body.description || '').trim(),
        price,
        originalPrice: parseFloat(body.originalPrice) || Math.ceil(price * 1.3),
        stock:         parseInt(body.stock) || 10,
        badge:         (body.badge || '').toLowerCase().trim(),
        featured:      false,
        rating:        avgRating,
        reviewCount:   parseInt(body.reviewCount) || reviews.length,
        images,
        videos:        [],
        audios:        [],
        supplier:      (body.sourceSite || '').trim(),
        supplierPrice: parseFloat(body.supplierPrice) || 0,
        sourceUrl:     (body.sourceUrl || '').trim(),
        sku:           (body.sku || '').trim(),
        importedAt:    new Date().toISOString(),
        importMethod:  'extension',
      };

      await db.collection('products').insertOne(prod);

      // Save reviews to reviews collection if any
      if (reviews.length > 0) {
        await db.collection('reviews').updateOne(
          { productId: String(prod.id) },
          { $set: { productId: String(prod.id), reviews, updatedAt: new Date().toISOString() } },
          { upsert: true }
        );
      }

      const { _id, ...prodOut } = prod;
      console.log(`[PUSH] "${prod.name}" from ${prod.supplier} -- id:${prod.id} rating:${avgRating} reviews:${reviews.length}`);
      return sendJSON(res, 201, { ...prodOut, reviewsSaved: reviews.length });
    }

    // -- SUPPLIER IMPORT -------------------------------------------------------
    // POST /api/import/products -- bulk insert products from parsed CSV rows
    if (p === '/api/import/products' && m === 'POST') {
      const body = await readJSON(req);
      const rows = body.products;
      if (!Array.isArray(rows) || rows.length === 0)
        return sendJSON(res, 400, { error: 'No products provided' });

      const db = getDb();
      const cats = await db.collection('categories').find({}, { projection: { _id: 0 } }).toArray();
      const catNames = cats.map(c => c.name);

      const imported = [];
      const skipped  = [];
      const newCats  = new Set();

      for (const row of rows) {
        const name = (row.name || '').trim();
        if (!name) { skipped.push({ row, reason: 'Missing name' }); continue; }

        const price = parseFloat(row.price) || 0;
        if (price <= 0) { skipped.push({ row, reason: 'Invalid price' }); continue; }

        // Auto-create category if new
        const cat = (row.category || 'Imported').trim();
        if (!catNames.includes(cat)) {
          const exists = await db.collection('categories').findOne({ name: cat });
          if (!exists) {
            await db.collection('categories').insertOne({ name: cat });
            catNames.push(cat);
            newCats.add(cat);
          }
        }

        // Build images array from URL string -- mirror through Cloudinary
        const imageUrls = (row.imageUrl || row.image || row.images || '')
          .split(/[,|;]+/).map(s => s.trim()).filter(Boolean);
        const images = [];
        for (const imgUrl of imageUrls.slice(0, 20)) {
          const finalUrl = await mirrorImageToCloudinary(imgUrl);
          images.push({ url: finalUrl, type: 'image/jpeg', name: 'imported' });
        }

        const prod = {
          id: nextPid++,
          name,
          brand:         (row.brand || row.Brand || '').trim() || 'Unknown',
          category:      cat,
          description:   (row.description || row.desc || '').trim(),
          price,
          originalPrice: parseFloat(row.originalPrice || row.mrp || row.comparePrice || price) || price,
          stock:         parseInt(row.stock || row.qty || row.quantity || 0) || 0,
          badge:         (row.badge || '').toLowerCase().trim(),
          featured:      String(row.featured || '').toLowerCase() === 'true',
          rating:        parseFloat(row.rating || 0) || 0,
          reviewCount:   0,
          images,
          videos:        [],
          audios:        [],
          supplier:      (row.supplier || body.supplierName || '').trim(),
          supplierSku:   (row.sku || row.supplierSku || row.SKU || '').trim(),
          importedAt:    new Date().toISOString(),
        };

        await db.collection('products').insertOne(prod);
        const { _id, ...prodOut } = prod;
        imported.push(prodOut);
      }

      console.log(`[IMPORT] ${imported.length} imported, ${skipped.length} skipped, ${newCats.size} new categories`);
      return sendJSON(res, 200, {
        imported: imported.length,
        skipped:  skipped.length,
        newCategories: [...newCats],
        skippedRows: skipped.slice(0, 20),
      });
    }

    // GET /api/import/template/:supplier -- download CSV template
    const tplm = p.match(/^\/api\/import\/template\/(\w+)$/);
    if (tplm && m === 'GET') {
      const tpl = tplm[1];
      const templates = {
        generic:        'name,brand,category,price,originalPrice,stock,description,imageUrl,badge,sku\nSample Product,Brand Name,Electronics,999,1499,50,Product description here,https://example.com/image.jpg,new,SKU001',
        dropshipindia:  'Product Name,Brand,Category,Selling Price,MRP,Stock Qty,Description,Image URL,SKU\nSample Product,Brand,Category,999,1499,50,Description,https://example.com/image.jpg,SKU001',
        cjdropshipping: 'productNameEn,categoryName,sellPrice,suggestPrice,variants_stock,description,productImage,sku\nSample Product,Electronics,999,1499,50,Description,https://example.com/image.jpg,CJ001',
        hubbazaar:      'Title,Vendor,Product Type,Variant Price,Compare At Price,Variant Inventory Qty,Body (HTML),Image Src,Tags\nSample Product,Brand,Electronics,999,1499,50,Description,https://example.com/image.jpg,new',
        shopify:        'Title,Vendor,Product Category,Variant Price,Compare At Price,Variant Inventory Qty,Body (HTML),Image Src,Tags,Variant SKU\nSample Product,Brand,Electronics,999,1499,50,Description,https://example.com/image.jpg,new,SKU001',
        woocommerce:    'Name,Regular price,Sale price,Stock,Short description,Images,Categories,SKU,Brands\nSample Product,1499,999,50,Description,https://example.com/image.jpg,Electronics,SKU001,Brand',
      };
      const csv = templates[tpl] || templates.generic;
      res.writeHead(200, {
        'Content-Type': 'text/csv',
        'Content-Disposition': `attachment; filename="shophere_import_${tpl}.csv"`,
      });
      return res.end(csv);
    }

    // -- CUSTOM COLUMNS --------------------------------------------------------
    // GET all column definitions
    if (p === '/api/customcolumns' && m === 'GET') {
      const db = getDb();
      const cols = await db.collection('customcolumns').find({}).sort({ order: 1 }).toArray();
      return sendJSON(res, 200, cols.map(({ _id, ...c }) => ({ ...c, id: _id.toString() })));
    }
    // POST create a new column definition
    if (p === '/api/customcolumns' && m === 'POST') {
      const body = await readJSON(req);
      if (!body.label || !body.label.trim()) return sendJSON(res, 400, { error: 'Column label is required' });
      const db = getDb();
      const count = await db.collection('customcolumns').countDocuments();
      const doc = {
        label: body.label.trim(),
        key: body.key || body.label.trim().toLowerCase().replace(/\s+/g, '_').replace(/[^a-z0-9_]/g, ''),
        type: body.type || 'text',           // text | number | select | date
        options: body.options || [],          // for select type
        showIn: body.showIn || ['inventory'], // inventory | products | both
        order: count,
        createdAt: new Date().toISOString()
      };
      const result = await db.collection('customcolumns').insertOne(doc);
      return sendJSON(res, 201, { ...doc, id: result.insertedId.toString() });
    }
    const ccid = p.match(/^\/api\/customcolumns\/([a-f0-9]{24})$/);
    // PUT update column definition
    if (ccid && m === 'PUT') {
      const body = await readJSON(req);
      const db = getDb();
      const { ObjectId } = require('mongodb');
      try {
        const { id, _id, ...upd } = body;
        await db.collection('customcolumns').updateOne({ _id: new ObjectId(ccid[1]) }, { $set: upd });
        return sendJSON(res, 200, { ok: true });
      } catch (e) { return sendJSON(res, 400, { error: e.message }); }
    }
    // DELETE column definition
    if (ccid && m === 'DELETE') {
      const db = getDb();
      const { ObjectId } = require('mongodb');
      try {
        const col = await db.collection('customcolumns').findOne({ _id: new ObjectId(ccid[1]) });
        if (col) {
          // Remove this field from all products
          await db.collection('products').updateMany({}, { $unset: { [`customFields.${col.key}`]: '' } });
        }
        await db.collection('customcolumns').deleteOne({ _id: new ObjectId(ccid[1]) });
        return sendJSON(res, 200, { deleted: true });
      } catch (e) { return sendJSON(res, 400, { error: e.message }); }
    }
    // POST /api/customcolumns/reorder
    if (p === '/api/customcolumns/reorder' && m === 'POST') {
      const body = await readJSON(req);
      const db = getDb();
      const { ObjectId } = require('mongodb');
      for (let i = 0; i < (body.ids || []).length; i++) {
        try { await db.collection('customcolumns').updateOne({ _id: new ObjectId(body.ids[i]) }, { $set: { order: i } }); } catch (e) {}
      }
      return sendJSON(res, 200, { ok: true });
    }
    // POST /api/products/:id/customfields -- save custom field values for a product
    const cfm = p.match(/^\/api\/products\/(\d+)\/customfields$/);
    if (cfm && m === 'POST') {
      const body = await readJSON(req);
      const db = getDb();
      const set = {};
      for (const [k, v] of Object.entries(body)) {
        set[`customFields.${k}`] = v;
      }
      await db.collection('products').updateOne({ id: +cfm[1] }, { $set: set });
      return sendJSON(res, 200, { ok: true });
    }

    // -- PAGE BLOCK IMAGE UPLOAD -----------------------------------------------
    // POST /api/pageblocks/upload -- upload an image for use in a page block
    if (p === '/api/pageblocks/upload' && m === 'POST') {
      const {files} = await parseMultipart(req);
      const imgFile = files.find(f => f.fieldName === 'image' && f.data && f.data.length > 0);
      if (!imgFile) return sendJSON(res, 400, { error: 'No image provided' });
      let url = '';
      const cloudUrl = await uploadToB2(imgFile.data, imgFile.mimeType, imgFile.filename);
      url = cloudUrl || saveFile(imgFile).url;
      return sendJSON(res, 200, { url });
    }

    // -- PAGE BLOCKS (Page Builder) --------------------------------------------
    if(p==='/api/pageblocks' && m==='GET') {
      const db = getDb();
      const blocks = await db.collection('pageblocks').find({}).sort({ order:1 }).toArray();
      const body = JSON.stringify(blocks.map(({_id,...b})=>({...b, id:_id.toString()})));
      // No-cache so store always gets fresh blocks after admin changes
      res.writeHead(200, { 'Content-Type':'application/json', 'Access-Control-Allow-Origin':'*', 'Cache-Control':'no-store,no-cache,must-revalidate', 'Pragma':'no-cache' });
      return res.end(body);
    }
    if(p==='/api/pageblocks' && m==='POST') {
      const body = await readJSON(req);
      const db = getDb();
      const count = await db.collection('pageblocks').countDocuments();
      const doc = { ...body, order: count, visible: body.visible !== false, createdAt: new Date().toISOString() };
      const result = await db.collection('pageblocks').insertOne(doc);
      return sendJSON(res, 201, { ...doc, id: result.insertedId.toString() });
    }
    const pbm = p.match(/^\/api\/pageblocks\/reorder$/);
    if(pbm && m==='POST') {
      const body = await readJSON(req);
      const db = getDb();
      const { ObjectId } = require('mongodb');
      for(let i=0; i<(body.ids||[]).length; i++) {
        try { await db.collection('pageblocks').updateOne({ _id: new ObjectId(body.ids[i]) }, { $set: { order: i } }); } catch(e) {}
      }
      return sendJSON(res, 200, { ok:true });
    }
    const pbid = p.match(/^\/api\/pageblocks\/([a-f0-9]{24})$/);
    if(pbid && m==='PUT') {
      const body = await readJSON(req);
      const db = getDb();
      const { ObjectId } = require('mongodb');
      try {
        const { id, _id, ...upd } = body;
        await db.collection('pageblocks').updateOne({ _id: new ObjectId(pbid[1]) }, { $set: upd });
        return sendJSON(res, 200, { ok:true });
      } catch(e) { return sendJSON(res, 400, { error: e.message }); }
    }
    if(pbid && m==='DELETE') {
      const db = getDb();
      const { ObjectId } = require('mongodb');
      try {
        await db.collection('pageblocks').deleteOne({ _id: new ObjectId(pbid[1]) });
        return sendJSON(res, 200, { deleted:true });
      } catch(e) { return sendJSON(res, 400, { error: e.message }); }
    }

    // -- ONE-TIME FIX: reset all blocks objectFit to contain, remove bad heights -
    if(p==='/api/pageblocks/fixall' && m==='POST') {
      const db = getDb();
      const blocks = await db.collection('pageblocks').find({}).toArray();
      let fixed = 0;
      for(const b of blocks){
        const upd = {};
        if(b.style){
          if(b.style.objectFit === 'cover') upd['style.objectFit'] = 'contain';
          if(b.style.minHeight) upd['style.minHeight'] = '';
        }
        // For gallery blocks: link stores the image height -- keep it but set objectFit
        if(b.type === 'gallery'){
          if(!b.style) upd['style'] = {};
          upd['style.objectFit'] = 'contain';
        }
        if(Object.keys(upd).length){
          await db.collection('pageblocks').updateOne({_id:b._id},{$set:upd});
          fixed++;
        }
      }
      return sendJSON(res, 200, { fixed, total: blocks.length });
    }

    // -- STATS -----------------------------------------------------------------
    if(p==='/api/stats'&&m==='GET') {
      const db = getDb();
      const [totalProducts, totalOrders, revAgg, lowStock, processing] = await Promise.all([
        db.collection('products').countDocuments(),
        db.collection('orders').countDocuments(),
        db.collection('orders').aggregate([{ $group: { _id: null, sum: { $sum: '$total' } } }]).toArray(),
        db.collection('products').countDocuments({ stock: { $gt: 0, $lte: 10 } }),
        db.collection('orders').countDocuments({ status: 'Processing' }),
      ]);
      return sendJSON(res,200,{
        totalProducts, totalOrders,
        totalRevenue: revAgg.length > 0 ? revAgg[0].sum : 0,
        lowStock, processing
      });
    }

    // -- VISITOR TRACKING -----------------------------------------------------
    // POST /api/visit -- record a page visit (geo done client-side)
    if(p==='/api/visit' && m==='POST'){
      try{
        const body = await readJSON(req);
        const db = getDb();
        // IP from header (in case client didn't send it)
        const serverIp = (req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim().replace('::ffff:','');

        // Block Cloudflare bots and crawlers -- they have no timezone and no real UA
        // Real browsers always send timezone; bots never do
        const ip = body.ip || serverIp || '';
        const isBot = !body.tz ||                          // no timezone = not a real browser
          ip.startsWith('2a06:98c0') ||                   // Cloudflare IP range
          ip.startsWith('2606:4700') ||                   // Cloudflare IP range
          (body.ua||'').includes('bot') ||
          (body.ua||'').includes('crawler') ||
          (body.ua||'').includes('spider') ||
          (body.ua||'').toLowerCase().includes('cloudflare');
        if (isBot) return sendJSON(res, 200, { ok: true, skipped: true });

        const visit = {
          ip:          ip,
          country:     body.country || 'Unknown',
          city:        body.city    || 'Unknown',
          region:      body.region  || '',
          countryCode: body.country || '',
          loc:         body.loc     || '',
          page:        body.page    || '/',
          ref:         body.ref     || '',
          ua:          body.ua      || '',
          device:      body.device  || 'desktop',
          os:          body.os      || '',
          browser:     body.browser || '',
          tz:          body.tz      || '',
          lang:        body.lang    || '',
          screen:      body.screen  || '',
          ts:          new Date().toISOString(),
          sessionId:   body.sessionId || '',
        };
        await db.collection('visits').insertOne(visit);
        return sendJSON(res,200,{ok:true});
      }catch(e){ console.warn('[visit]',e.message); return sendJSON(res,200,{ok:false}); }
    }

    // GET /api/analytics/regeo -- fix old Unknown visits by re-looking up IPs
    if(p==='/api/analytics/regeo' && m==='POST'){
      const db = getDb();
      const unknowns = await db.collection('visits').find({country:'Unknown',ip:{$exists:true,$ne:''}},{projection:{_id:1,ip:1}}).limit(20).toArray();
      let fixed = 0;
      for(const v of unknowns){
        try{
          const ip = v.ip.replace('::ffff:','');
          if(!ip||ip==='127.0.0.1') continue;
          const geoRes = await new Promise((res2,rej)=>{
            const req2=https.get(`https://ipapi.co/${ip}/json/`,r=>{
              let d='';r.on('data',c=>d+=c);r.on('end',()=>res2(d));
            });
            req2.setTimeout(3000,()=>{req2.destroy();rej(new Error('timeout'));});
            req2.on('error',rej);
          });
          const geo=JSON.parse(geoRes);
          if(geo&&!geo.error&&geo.country_name){
            await db.collection('visits').updateOne({_id:v._id},{$set:{country:geo.country,city:geo.city||'',region:geo.region||'',countryCode:geo.country}});
            fixed++;
          }
          await new Promise(r=>setTimeout(r,300)); // rate limit
        }catch(e){}
      }
      return sendJSON(res,200,{fixed,total:unknowns.length});
    }

    // GET /api/analytics -- get visit stats for admin
    if(p==='/api/analytics' && m==='GET'){
      const db = getDb();
      const range = sp.get('range')||'7';
      const since = new Date(Date.now() - parseInt(range)*24*60*60*1000).toISOString();
      const [total, recent, countries, cities, devices, browsers, today, live, recentVisitors] = await Promise.all([
        db.collection('visits').countDocuments(),
        db.collection('visits').countDocuments({ ts:{ $gte:since } }),
        db.collection('visits').aggregate([{$match:{ts:{$gte:since}}},{$group:{_id:'$country',count:{$sum:1}}},{$sort:{count:-1}},{$limit:10}]).toArray(),
        db.collection('visits').aggregate([{$match:{ts:{$gte:since}}},{$group:{_id:{city:'$city',country:'$country'},count:{$sum:1}}},{$sort:{count:-1}},{$limit:10}]).toArray(),
        db.collection('visits').aggregate([{$match:{ts:{$gte:since}}},{$group:{_id:'$device',count:{$sum:1}}},{$sort:{count:-1}}]).toArray(),
        db.collection('visits').aggregate([{$match:{ts:{$gte:since}}},{$group:{_id:'$browser',count:{$sum:1}}},{$sort:{count:-1}},{$limit:5}]).toArray(),
        db.collection('visits').countDocuments({ ts:{ $gte: new Date(new Date().setHours(0,0,0,0)).toISOString() } }),
        db.collection('visits').countDocuments({ ts:{ $gte: new Date(Date.now()-5*60*1000).toISOString() } }),
        // Last 50 visitors with details
        db.collection('visits').find({},{projection:{_id:0,ip:1,country:1,city:1,region:1,countryCode:1,device:1,os:1,browser:1,ts:1,page:1,ref:1}})
          .sort({ts:-1}).limit(50).toArray(),
      ]);
      const dailyAgg = await db.collection('visits').aggregate([
        {$match:{ts:{$gte:since}}},
        {$group:{_id:{$substr:['$ts',0,10]},count:{$sum:1}}},
        {$sort:{_id:1}}
      ]).toArray();
      return sendJSON(res,200,{ total, recent, today, live, countries,
        cities: cities.map(x=>({_id:`${x._id.city||'?'}, ${x._id.country||'?'}`, count:x.count})),
        devices, browsers, daily:dailyAgg, recentVisitors });
    }

    // -- POST /api/watch -- save video watch duration -------------------------
    if(p==='/api/watch' && m==='POST'){
      try{
        const body = await new Promise((resolve)=>{
          const chunks=[];
          req.on('data',c=>chunks.push(c));
          req.on('end',()=>resolve(Buffer.concat(chunks).toString()));
          req.on('error',()=>resolve(''));
        });
        const d = JSON.parse(body||'{}');
        if(!d.productId || !d.durationSeconds) return sendJSON(res,200,{ok:true});
        const db = getDb();
        await db.collection('watch_events').insertOne({
          productId:   String(d.productId),
          productName: String(d.productName||''),
          durationSeconds: Math.round(Number(d.durationSeconds)||0),
          userId:   d.userId   || null,
          userName: d.userName || null,
          userEmail:d.userEmail|| null,
          userPhone:d.userPhone|| null,
          sessionId:d.sessionId|| null,
          type:     d.type || 'video_watch',
          ts:       new Date().toISOString(),
          ua:       (req.headers['user-agent']||'').substring(0,120)
        });
        return sendJSON(res,200,{ok:true});
      }catch(e){ return sendJSON(res,200,{ok:true}); }
    }

    // -- GET /api/watch-stats -- watch duration stats for admin ---------------
    if(p==='/api/watch-stats' && m==='GET'){
      try{
        const db = getDb();
        const range = sp.get('range')||'365';
        const since = new Date(Date.now() - parseInt(range)*24*60*60*1000).toISOString();

        // Per-product totals
        const byProduct = await db.collection('watch_events').aggregate([
          {$match:{ts:{$gte:since}}},
          {$group:{
            _id:'$productId',
            productName:{$last:'$productName'},
            totalSec:{$sum:'$durationSeconds'},
            views:{$sum:1}
          }},
          {$sort:{totalSec:-1}},
          {$limit:20}
        ]).toArray();

        // Per-customer totals — group by userEmail (most reliable identifier)
        const byCustomer = await db.collection('watch_events').aggregate([
          {$match:{ts:{$gte:since}, userEmail:{$ne:null}}},
          {$group:{
            _id:'$userEmail',
            userName:{$last:'$userName'},
            userEmail:{$last:'$userEmail'},
            userPhone:{$last:'$userPhone'},
            totalSec:{$sum:'$durationSeconds'},
            views:{$sum:1}
          }},
          {$sort:{totalSec:-1}},
          {$limit:50}
        ]).toArray();

        // Recent 50 events
        const recent = await db.collection('watch_events')
          .find({},{projection:{_id:0}})
          .sort({ts:-1}).limit(50).toArray();

        return sendJSON(res,200,{byProduct, byCustomer, recent});
      }catch(e){ return sendJSON(res,500,{error:e.message}); }
    }

    // -- UPLOADED FILES --------------------------------------------------------
    if(p.startsWith('/uploads/')){
      const fn=decodeURIComponent(p.slice(9));
      const fp=path.join(UPLOAD_DIR,fn);
      if(!fs.existsSync(fp)){res.writeHead(404);return res.end('Not found');}
      const ext=path.extname(fn).toLowerCase();
      res.writeHead(200,{'Content-Type':MIME_MAP[ext]||'application/octet-stream','Cache-Control':'public,max-age=86400'});
      return fs.createReadStream(fp).pipe(res);
    }

    // -- STATIC HTML/CSS/JS ----------------------------------------------------
    // Force fresh admin.html with version check
    if (p === '/admin.html' || p === '/admin') {
      const ver = '1216001';
      if (sp.get('v') !== ver) {
        res.writeHead(302, { 'Location': '/admin.html?v=' + ver, 'Cache-Control': 'no-store' });
        return res.end();
      }
    }

    let fp = p==='/' ? '/index.html' : p;
    fp = path.join(BASE_DIR, fp);
    fs.readFile(fp,(err,data)=>{
      if(err){res.writeHead(404,{'Content-Type':'text/html'});return res.end('<h1>404 Not Found</h1>');}
      const ext=path.extname(fp).toLowerCase();
      const mime = MIME_MAP[ext]||'text/plain';
      // Never cache HTML, CSS, JS -- always serve fresh after deploy
      const noCache = ['.html','.css','.js'].includes(ext);
      const cacheHdr = noCache
        ? {'Cache-Control':'no-store,no-cache,must-revalidate','Pragma':'no-cache','Expires':'0'}
        : {'Cache-Control':'public,max-age=86400'};
      res.writeHead(200,{'Content-Type':mime,...cacheHdr});
      res.end(data);
    });

  } catch(err) {
    console.error('[ERR]', err.stack);
    sendJSON(res,500,{error:'Server error: '+err.message});
  }
});

async function startServer() {
  await connectDB();
  await seedCollections();
  await deriveCounters();
  await loadCloudinaryConfig();
  server.listen(PORT, () => {
    console.log(`\n    ShopHere.in    http://localhost:${PORT}`);
    console.log(`     Admin Panel    http://localhost:${PORT}/admin.html\n`);

    // Keep-alive ping every 14 minutes to prevent Render free tier sleep
    if (process.env.RENDER) {
      const https = require('https');
      const domain = process.env.CUSTOM_DOMAIN || 'shophere.in';
      setInterval(() => {
        try {
          https.get(`https://${domain}/api/stats`, res => {
            console.log(`[KEEP-ALIVE] ping ${domain}  ${res.statusCode}`);
          }).on('error', () => {});
        } catch(e) {}
      }, 14 * 60 * 1000); // 14 minutes
    }
  });
}

startServer();
