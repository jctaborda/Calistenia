import express from 'express';
import https from 'https';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '127.0.0.1'; // Bind to localhost by default for security

// Admin token for state-mutating endpoints (S-2 fix)
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || crypto.randomBytes(32).toString('hex');
console.log('Admin token (use in Authorization header):', ADMIN_TOKEN);

// Whitelist of allowed public paths (S-1 fix)
const PUBLIC_PATHS = [
  'index.html',
  'admin.html',
  'manifest.json',
  'css/',
  'js/',
  'data/',
  'assets/',
  'wasm/',
];

// Denied file extensions (S-1 fix)
const DENIED_EXTENSIONS = ['.pem', '.key', '.crt', '.env', '.log'];

// Denied file names (S-1 fix)
const DENIED_FILES = [
  'server.js',
  'package.json',
  'package-lock.json',
  '.gitignore',
  '.git/',
  'scripts/',
  'tests/',
  'Docs/',
];

// Security headers middleware (M-25 fix) - MUST be before express.static
app.use((req, res, next) => {
  // Prevent clickjacking - X-Frame-Options for legacy browsers
  res.setHeader('X-Frame-Options', 'DENY');

  // Control referrer information leakage
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  // Isolate browsing context (required for SharedArrayBuffer if used later)
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');

  // Restrict browser features not needed by the app
  // H-2 FIX: Changed camera=() to camera=(self) to allow AI form tracking
  res.setHeader(
    'Permissions-Policy',
    'accelerometer=(), camera=(self), geolocation=(), microphone=()'
  );

  next();
});

// Authentication middleware for admin endpoints (S-2 fix)
function requireAdminAuth(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res
      .status(401)
      .json({ success: false, message: 'Unauthorized: missing or invalid token' });
  }

  const token = authHeader.substring(7);
  if (token !== ADMIN_TOKEN) {
    return res.status(403).json({ success: false, message: 'Forbidden: invalid token' });
  }

  next();
}

// Self-signed certs for development (generate with openssl if needed)
const options = {
  key: fs.readFileSync(path.join(__dirname, 'localhost+2-key.pem')),
  cert: fs.readFileSync(path.join(__dirname, 'localhost+2.pem')),
};

// Validate JSON data structure before writing (S-2 fix)
function validateDataPayload(data, filename) {
  if (!data || typeof data !== 'object') {
    throw new Error('Invalid data: must be an object');
  }

  // Basic schema validation for known data files
  if (filename === 'data.json' || filename === 'data-es.json') {
    if (!Array.isArray(data.exercises)) {
      throw new Error('Invalid data: missing exercises array');
    }
    if (!Array.isArray(data.routines)) {
      throw new Error('Invalid data: missing routines array');
    }
  }

  if (filename === 'skill-modules.json' || filename === 'skill-modules-es.json') {
    if (!Array.isArray(data.modules)) {
      throw new Error('Invalid data: missing modules array');
    }
  }

  if (filename === 'ai-exercise-config.json' || filename === 'ai-exercise-config-es.json') {
    if (!Array.isArray(data.configs)) {
      throw new Error('Invalid data: missing configs array');
    }
  }

  return true;
}

// Atomic write with temp file (S-2 fix)
function atomicWriteFile(targetPath, content) {
  const tempPath = targetPath + '.tmp';
  fs.writeFileSync(tempPath, content);
  fs.renameSync(tempPath, targetPath);
}

// Update version files after data save (S-4 fix)
function updateVersionFiles(filename) {
  try {
    const dataPath = path.join(__dirname, 'data', filename);
    const dataContent = fs.readFileSync(dataPath, 'utf8');
    const data = JSON.parse(dataContent);

    // Determine version file name
    const versionFile = filename.replace('.json', '-version.json');
    const versionPath = path.join(__dirname, 'data', versionFile);

    // Update version data
    const versionData = {
      dataVersion: new Date().toISOString(),
      lastUpdated: new Date().toISOString(),
      generatedAt: new Date().toISOString(),
    };

    atomicWriteFile(versionPath, JSON.stringify(versionData, null, 2) + '\n');
    console.log(`Version file updated: ${versionFile}`);
  } catch (error) {
    console.error('Error updating version files:', error);
  }
}

// API endpoint to update data.json (English version)
app.put('/data/data.json', requireAdminAuth, express.json({ limit: '500kb' }), (req, res) => {
  try {
    const data = req.body;
    validateDataPayload(data, 'data.json');

    const dataPath = path.join(__dirname, 'data', 'data.json');
    atomicWriteFile(dataPath, JSON.stringify(data, null, 2));

    // Update version file (S-4 fix)
    updateVersionFiles('data.json');

    console.log('Data (en) saved successfully. Size:', JSON.stringify(data).length, 'bytes');
    res.json({ success: true, message: 'Data saved successfully' });
  } catch (error) {
    console.error('Error saving data:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// API endpoint to update data-es.json (Spanish version)
app.put('/data/data-es.json', requireAdminAuth, express.json({ limit: '500kb' }), (req, res) => {
  try {
    const data = req.body;
    validateDataPayload(data, 'data-es.json');

    const dataPath = path.join(__dirname, 'data', 'data-es.json');
    atomicWriteFile(dataPath, JSON.stringify(data, null, 2));

    // Update version file (S-4 fix)
    updateVersionFiles('data-es.json');

    console.log('Data-es saved successfully. Size:', JSON.stringify(data).length, 'bytes');
    res.json({ success: true, message: 'Data saved successfully' });
  } catch (error) {
    console.error('Error saving data:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// API endpoint to update skill-modules.json (English)
app.put(
  '/data/skill-modules.json',
  requireAdminAuth,
  express.json({ limit: '500kb' }),
  (req, res) => {
    try {
      const data = req.body;
      validateDataPayload(data, 'skill-modules.json');

      const dataPath = path.join(__dirname, 'data', 'skill-modules.json');
      atomicWriteFile(dataPath, JSON.stringify(data, null, 2));

      console.log('Skill modules (en) saved successfully.');
      res.json({ success: true, message: 'Skill modules (en) saved' });
    } catch (error) {
      console.error('Error saving skill modules (en):', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
);

// API endpoint to update skill-modules-es.json (Spanish)
app.put(
  '/data/skill-modules-es.json',
  requireAdminAuth,
  express.json({ limit: '500kb' }),
  (req, res) => {
    try {
      const data = req.body;
      validateDataPayload(data, 'skill-modules-es.json');

      const dataPath = path.join(__dirname, 'data', 'skill-modules-es.json');
      atomicWriteFile(dataPath, JSON.stringify(data, null, 2));

      console.log('Skill modules (es) saved successfully.');
      res.json({ success: true, message: 'Skill modules (es) saved' });
    } catch (error) {
      console.error('Error saving skill modules (es):', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
);

// API endpoint to update ai-exercise-config.json (English)
app.put(
  '/data/ai-exercise-config.json',
  requireAdminAuth,
  express.json({ limit: '500kb' }),
  (req, res) => {
    try {
      const data = req.body;
      validateDataPayload(data, 'ai-exercise-config.json');

      const dataPath = path.join(__dirname, 'data', 'ai-exercise-config.json');
      atomicWriteFile(dataPath, JSON.stringify(data, null, 2));

      console.log('AI config (en) saved successfully.');
      res.json({ success: true, message: 'AI config (en) saved' });
    } catch (error) {
      console.error('Error saving AI config (en):', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
);

// API endpoint to update ai-exercise-config-es.json (Spanish)
app.put(
  '/data/ai-exercise-config-es.json',
  requireAdminAuth,
  express.json({ limit: '500kb' }),
  (req, res) => {
    try {
      const data = req.body;
      validateDataPayload(data, 'ai-exercise-config-es.json');

      const dataPath = path.join(__dirname, 'data', 'ai-exercise-config-es.json');
      atomicWriteFile(dataPath, JSON.stringify(data, null, 2));

      console.log('AI config (es) saved successfully.');
      res.json({ success: true, message: 'AI config (es) saved' });
    } catch (error) {
      console.error('Error saving AI config (es):', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
);

// API endpoint to upload image files (S-3 fix)
app.post(
  '/upload/image',
  requireAdminAuth,
  express.raw({ type: '*/*', limit: '10mb' }),
  (req, res) => {
    try {
      const { filename, exerciseId } = req.query;
      if (!req.body || !filename) {
        return res.status(400).json({ success: false, message: 'No file provided' });
      }

      // Sanitize filename and exerciseId (S-3 fix)
      const sanitizedFilename = path.basename(filename);
      const sanitizedExerciseId = exerciseId ? path.basename(exerciseId) : 'unknown';

      // Validate extension (S-3 fix)
      const ext = sanitizedFilename.split('.').pop().toLowerCase();
      const allowedImageExts = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
      const allowedVideoExts = ['mp4', 'webm', 'ogg'];

      if (!allowedImageExts.includes(ext) && !allowedVideoExts.includes(ext)) {
        return res.status(400).json({
          success: false,
          message: `Invalid file extension. Allowed: ${[...allowedImageExts, ...allowedVideoExts].join(', ')}`,
        });
      }

      // Determine target directory based on filename extension
      let targetDir, targetPath;

      if (allowedVideoExts.includes(ext)) {
        // Video files go to videos folder
        targetDir = path.join(__dirname, 'assets', 'videos', 'exercises');
        targetPath = path.join(targetDir, `${sanitizedExerciseId}-${sanitizedFilename}`);
      } else {
        // Image files go to images folder
        targetDir = path.join(__dirname, 'assets', 'images', 'exercises');
        targetPath = path.join(targetDir, `${sanitizedExerciseId}-${sanitizedFilename}`);
      }

      // Verify path is within target directory (S-3 fix)
      const resolvedPath = path.resolve(targetPath);
      if (!resolvedPath.startsWith(path.resolve(targetDir) + path.sep)) {
        return res.status(400).json({ success: false, message: 'Invalid file path' });
      }

      // Ensure directory exists
      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      // Write file
      fs.writeFileSync(targetPath, req.body);
      console.log('File uploaded successfully:', targetPath);

      // Return relative path
      const relativePath = path
        .join('assets', path.relative('assets', targetPath))
        .replace(/\\/g, '/');
      res.json({ success: true, path: relativePath, filename: sanitizedFilename });
    } catch (error) {
      console.error('Error uploading file:', error);
      res.status(500).json({ success: false, message: error.message });
    }
  }
);

// Serve static files with path whitelist (S-1 fix)
// MediaPipe models are now served locally from assets/mediapipe
app.use(
  express.static(__dirname, {
    setHeaders: (res, filepath) => {
      // Check if path is in whitelist (S-1 fix)
      const relativePath = path.relative(__dirname, filepath);

      // Check for denied files/extensions
      const isDenied =
        DENIED_FILES.some((denied) => relativePath.startsWith(denied)) ||
        DENIED_EXTENSIONS.some((ext) => filepath.endsWith(ext));

      if (isDenied) {
        res.status(403);
        return res.end();
      }

      // Check if path is in whitelist
      const isWhitelisted = PUBLIC_PATHS.some((publicPath) => relativePath.startsWith(publicPath));

      if (!isWhitelisted) {
        res.status(404);
        return res.end();
      }

      // Ensure JS modules get correct MIME type
      if (filepath.endsWith('.js')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        // CORS only needed for CDN loading in development
        if (process.env.NODE_ENV === 'development') {
          res.setHeader('Access-Control-Allow-Origin', '*');
        }
      }

      // Set correct MIME type for font files
      if (
        filepath.endsWith('.ttf') ||
        filepath.endsWith('.woff') ||
        filepath.endsWith('.woff2') ||
        filepath.endsWith('.eot')
      ) {
        if (process.env.NODE_ENV === 'development') {
          res.setHeader('Access-Control-Allow-Origin', '*');
        }
      }

      // Set MIME type for MediaPipe model files
      if (filepath.endsWith('.tflite') || filepath.endsWith('.task') || filepath.endsWith('.bin')) {
        res.setHeader('Content-Type', 'application/octet-stream');
      }

      // Set MIME type for WASM files
      if (filepath.endsWith('.wasm')) {
        res.setHeader('Content-Type', 'application/wasm');
      }
    },
  })
);

https.createServer(options, app).listen(PORT, HOST, () => {
  console.log(`HTTPS server running at https://${HOST}:${PORT}`);
  console.log('Admin tool available at: https://localhost:3000/admin.html');
  console.log('Admin token for API calls:', ADMIN_TOKEN);
});
