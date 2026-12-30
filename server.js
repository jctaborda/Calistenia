import express from 'express';
import https from 'https';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3000;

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
  res.setHeader('Permissions-Policy', 
    'accelerometer=(), camera=(self), geolocation=(), microphone=()'
  );
  
  next();
});

// Self-signed certs for development (generate with openssl if needed)
const options = {
  key: fs.readFileSync(path.join(__dirname, 'localhost+2-key.pem')),
  cert: fs.readFileSync(path.join(__dirname, 'localhost+2.pem')),
};

// API endpoint to update data.json (English version)
app.put('/data/data.json', express.json({ limit: '500kb' }), (req, res) => {
  try {
    const data = req.body;
    const dataPath = path.join(__dirname, 'data', 'data.json');
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    console.log('Data (en) saved successfully. Size:', JSON.stringify(data).length, 'bytes');
    res.json({ success: true, message: 'Data saved successfully' });
  } catch (error) {
    console.error('Error saving data:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// API endpoint to update data-es.json (Spanish version)
app.put('/data/data-es.json', express.json({ limit: '500kb' }), (req, res) => {
  try {
    const data = req.body;
    const dataPath = path.join(__dirname, 'data', 'data-es.json');
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    console.log('Data-es saved successfully. Size:', JSON.stringify(data).length, 'bytes');
    res.json({ success: true, message: 'Data saved successfully' });
  } catch (error) {
    console.error('Error saving data:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// API endpoint to update skill-modules.json (English)
app.put('/data/skill-modules.json', express.json({ limit: '500kb' }), (req, res) => {
  try {
    const data = req.body;
    const dataPath = path.join(__dirname, 'data', 'skill-modules.json');
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    console.log('Skill modules (en) saved successfully.');
    res.json({ success: true, message: 'Skill modules (en) saved' });
  } catch (error) {
    console.error('Error saving skill modules (en):', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// API endpoint to update skill-modules-es.json (Spanish)
app.put('/data/skill-modules-es.json', express.json({ limit: '500kb' }), (req, res) => {
  try {
    const data = req.body;
    const dataPath = path.join(__dirname, 'data', 'skill-modules-es.json');
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    console.log('Skill modules (es) saved successfully.');
    res.json({ success: true, message: 'Skill modules (es) saved' });
  } catch (error) {
    console.error('Error saving skill modules (es):', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// API endpoint to update ai-exercise-config.json (English)
app.put('/data/ai-exercise-config.json', express.json({ limit: '500kb' }), (req, res) => {
  try {
    const data = req.body;
    const dataPath = path.join(__dirname, 'data', 'ai-exercise-config.json');
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    console.log('AI config (en) saved successfully.');
    res.json({ success: true, message: 'AI config (en) saved' });
  } catch (error) {
    console.error('Error saving AI config (en):', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// API endpoint to update ai-exercise-config-es.json (Spanish)
app.put('/data/ai-exercise-config-es.json', express.json({ limit: '500kb' }), (req, res) => {
  try {
    const data = req.body;
    const dataPath = path.join(__dirname, 'data', 'ai-exercise-config-es.json');
    fs.writeFileSync(dataPath, JSON.stringify(data, null, 2));
    console.log('AI config (es) saved successfully.');
    res.json({ success: true, message: 'AI config (es) saved' });
  } catch (error) {
    console.error('Error saving AI config (es):', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// API endpoint to upload image files
app.post('/upload/image', express.raw({ type: '*/*' }), (req, res) => {
  try {
    const { filename, exerciseId } = req.query;
    if (!req.body || !filename) {
      return res.status(400).json({ success: false, message: 'No file provided' });
    }
    
    // Determine target directory based on filename extension
    const ext = filename.split('.').pop().toLowerCase();
    let targetDir, targetPath;
    
    if (['mp4', 'webm', 'ogg'].includes(ext)) {
      // Video files go to videos folder
      targetDir = path.join(__dirname, 'assets', 'videos', 'exercises');
      targetPath = path.join(targetDir, `${exerciseId || 'unknown'}-${filename}`);
    } else {
      // Image files go to images folder
      targetDir = path.join(__dirname, 'assets', 'images', 'exercises');
      targetPath = path.join(targetDir, `${exerciseId || 'unknown'}-${filename}`);
    }
    
    // Ensure directory exists
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    
    // Write file
    fs.writeFileSync(targetPath, req.body);
    console.log('File uploaded successfully:', targetPath);
    
    // Return relative path
    const relativePath = path.join('assets', path.relative('assets', targetPath)).replace(/\\/g, '/');
    res.json({ success: true, path: relativePath, filename: filename });
  } catch (error) {
    console.error('Error uploading file:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// Serve static files only - no custom routes needed
// MediaPipe models are now served locally from assets/mediapipe
app.use(express.static(__dirname, {
  setHeaders: (res, filepath) => {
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
    if (filepath.endsWith('.ttf') || filepath.endsWith('.woff') || filepath.endsWith('.woff2') || filepath.endsWith('.eot')) {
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
  }
}));

https.createServer(options, app).listen(PORT, '0.0.0.0', () => {
  console.log(`HTTPS server running at https://0.0.0.0:${PORT}`);
  console.log('Admin tool available at: https://localhost:3000/admin.html');
});
