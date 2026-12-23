require('dotenv').config();
const path = require('path');
const express = require('express');
const mysql = require('mysql2');
const {
  S3Client,
  GetObjectCommand,
  ListObjectsV2Command,
} = require('@aws-sdk/client-s3');

const app = express();
const PORT = process.env.PORT || 3001;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use(express.static(path.join(__dirname, 'public')));

const b2 = new S3Client({
  region: process.env.B2_REGION,
  endpoint: process.env.B2_ENDPOINT,
  credentials: {
    accessKeyId: process.env.B2_KEY_ID,
    secretAccessKey: process.env.B2_APP_KEY,
  },
});

const db = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  port: Number(process.env.DB_PORT) || 4000,
  ssl: {
    minVersion: 'TLSv1.2',
    rejectUnauthorized: true,
  },
  waitForConnections: true,
  connectionLimit: 10,
  enableKeepAlive: true,
});

db.getConnection((err, connection) => {
  if (err) {
    console.error('Помилка підключення до БД:', err.code, err.message);
    return;
  }
  console.log('Підключено до хмарної бази даних TiDB Cloud!');
  connection.release();
});

app.get('/', async (req, res) => {
  try {
    const response = await b2.send(
      new ListObjectsV2Command({
        Bucket: process.env.B2_BUCKET_NAME,
        Delimiter: '/',
      })
    );

    let rows = [];
    try {
      [rows] = await db.promise().query('SELECT name, image FROM books');
    } catch (err) {
      console.error('Помилка завантаження обкладинок:', err.message);
    }

    const covers = new Map(rows.map((row) => [row.name, row.image]));

    const books = (response.CommonPrefixes || [])
      .map((item) => item.Prefix.replace(/\/+$/, ''))
      .filter(Boolean)
      .map((name) => ({ name, image: covers.get(name) || null }));

    res.render('index', { books });
  } catch (err) {
    console.error('Помилка завантаження списку книг:', err);
    res.render('index', { books: [] });
  }
});

app.get('/cover/:bookName', async (req, res) => {
  try {
    const response = await b2.send(
      new GetObjectCommand({
        Bucket: process.env.B2_BUCKET_NAME,
        Key: `${req.params.bookName}/cover.jpg`,
      })
    );

    const image = await response.Body.transformToByteArray();
    res.type('jpg').send(Buffer.from(image));
  } catch (err) {
    if (err.name === 'NoSuchKey') {
      return res.sendStatus(404);
    }
    console.error('Помилка завантаження обкладинки:', err);
    res.sendStatus(500);
  }
});

app.get('/book/:bookName', async (req, res) => {
  const bookName = req.params.bookName.replace(/^\/+|\/+$/g, '');

  if (!bookName || bookName.split('/').includes('..')) {
    return res.status(400).send('Некоректна назва книги');
  }

  try {
    const prefix = `${bookName}/`;
    const response = await b2.send(
      new ListObjectsV2Command({
        Bucket: process.env.B2_BUCKET_NAME,
        Prefix: prefix,
      })
    );

    const chapters = (response.Contents || [])
      .map((item) => item.Key)
      .filter((key) => key.endsWith('.txt'))
      .map((key) => key.slice(prefix.length))
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    res.render('book', { bookName, chapters });
  } catch (err) {
    console.error('Помилка завантаження глав книги:', err);
    res.status(500).send('Помилка завантаження глав книги');
  }
});

app.get(/^\/chapter\/(.+)$/, async (req, res) => {
  try {
    const rawPath = req.params[0].replace(/^\/+|\/+$/g, '');

    if (!rawPath || rawPath.split('/').includes('..')) {
      return res.status(400).send('Некоректний шлях до глави');
    }
    

    const key = rawPath.endsWith('.txt') ? rawPath : `${rawPath}.txt`;
    const parts = key.split('/');
    const bookName = parts.length > 1 ? parts[0] : null;

    const response = await b2.send(
      new GetObjectCommand({
        Bucket: process.env.B2_BUCKET_NAME,
        Key: key,
      })
    );

    const text = await response.Body.transformToString('utf-8');
    res.render('chapter', { title: key, text, bookName });
  } catch (err) {
    if (err.name === 'NoSuchKey') {
      return res.status(404).send('Главу не знайдено');
    }
    console.error(err);
    res.status(500).send('Помилка завантаження файлу');
  }
});

app.get("/googleca555b9c7d20c1f7.html", (req, res) => {
  res.sendFile(path.join(__dirname, "googleca555b9c7d20c1f7.html"));
});

app.get('/sitemap.xml', async (req, res) => {
  try {
    const response = await b2.send(
      new ListObjectsV2Command({
        Bucket: process.env.B2_BUCKET_NAME,
        Delimiter: '/',
      })
    );

    const site = 'https://littera-bc29.onbelmo.uk';
    const urls = [`${site}/`]
      .concat(
        (response.CommonPrefixes || []).map(
          (item) => `${site}/book/${encodeURIComponent(item.Prefix.replace(/\/+$/, ''))}`
        )
      )
      .map((url) => `<url><loc>${url}</loc></url>`)
      .join('');

    res
      .type('application/xml')
      .send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  } catch (err) {
    console.error(err);
    res.sendStatus(500);
  }
});

app.listen(PORT, () => {
  console.log(`Сервер запущено на порту ${PORT}`);
});